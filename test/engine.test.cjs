"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { parseCsv, validateCsv, validateRules, MAX_CHARS } = require("../engine.js");
const at = x => path.join(__dirname, "..", x);
const sample = fs.readFileSync(at("examples/sample.csv"), "utf8");
const rules = require("../examples/rules.json");
test("parse quoted commas, escaped quotes, multiline CRLF and BOM; preserve source lines", () => {
  assert.deepEqual(parseCsv('\uFEFFid,notes\r\n1,"a, ""b""\r\nc"\r\n\r\n2,last'), [
    {line:1,values:["id","notes"]},{line:2,values:["1",'a, "b"\nc']},{line:5,values:["2","last"]}
  ]);
});
test("handles trailing empty field and distinguishes quoted blank record from blank lines", () => {
  assert.deepEqual(parseCsv('a,b\n1,\n'), [{line:1,values:["a","b"]},{line:2,values:["1",""]}]);
  assert.equal(validateCsv('id\n\n""\n',{columns:{id:{required:true}}}).errors, 1);
});
test("reports malformed quoting, absent headers, and duplicate/empty header fields", () => {
  assert.throws(() => parseCsv('a\n"b'), /Unclosed/);
  assert.throws(() => parseCsv('a\n"b"q'), /closing quote/);
  assert.throws(() => parseCsv('a\nb"q'), /Unexpected quote/);
  assert.throws(() => validateCsv('  \n'), /no header/);
  assert.throws(() => validateCsv('a, a\n1,2'), /duplicate/);
  assert.throws(() => validateCsv('a,\n1,2'), /blank/);
});
test("sample produces expected diagnostics with original and duplicate positions", () => {
  const r = validateCsv(sample,rules);
  assert.deepEqual([r.records,r.checkedRows,r.errors,r.warnings],[6,6,2,2]);
  assert.deepEqual(r.issues.map(i=>[i.code,i.line,i.firstLine]),[
    ["duplicate_key",4,2],["invalid_date",5,undefined],["missing_value",6,undefined],["outside_range",7,undefined]]);
  assert.doesNotMatch(JSON.stringify(r), /FC-001|Demo Wetland|Fictional record/);
});
test("checks absent configured headers and skips wrong-width data rows", () => {
  const r = validateCsv('id,length\nx\nx,1\n', {columns:{missing:{required:true}},unique:[["id"]]});
  assert.deepEqual([r.records,r.malformedRows,r.checkedRows,r.errors],[2,1,1,2]);
  assert.deepEqual(r.issues.map(i=>i.code),["missing_column","row_width"]);
});
test("composite uniqueness is case-sensitive and does not flag blanks", () => {
  const r = validateCsv('site,id\nA,01\n A , 01 \nA,1\na,01\nA,\nA,', {unique:[["site","id"]]});
  assert.deepEqual(r.issues.map(i=>[i.line,i.firstLine]),[[3,2]]);
});
test("numeric types, inclusive limits and genuine ISO calendar dates", () => {
  const r=validateCsv('n,date\n0,2000-02-29\n+1e1,1900-02-29\n.5,0000-01-01\n0x10,2026-03-10\n1e999,2026-03-10\n-1,2026-03-10\n,', {columns:{n:{type:"number",min:0,max:10},date:{type:"date"}}});
  assert.deepEqual(r.issues.map(i=>i.code),["invalid_date","invalid_date","invalid_number","invalid_number","outside_range"]);
});
test("reject invalid config, duplicate keys and limits", () => {
  assert.throws(() => validateRules({columns:{x:{type:"text",min:0}}}), /min/);
  assert.throws(() => validateRules({columns:{x:{type:"number",min:2,max:1}}}), /exceeds/);
  assert.throws(() => validateRules({columns:{x:{required:1}}}), /required/);
  assert.throws(() => validateRules({unique:[["x","y"],["y","x"]]}), /Duplicate/);
  assert.throws(() => validateRules({unknown:1}), /Unknown/);
  assert.throws(() => parseCsv("x".repeat(MAX_CHARS+1)), /limit/);
  assert.throws(() => parseCsv(",".repeat(500000)), /cell limit/);
});
test("supports literal header names safely and bounds detailed reports", () => {
  assert.equal(validateCsv('__proto__\nx\n', JSON.parse('{"columns":{"__proto__":{"required":true}}}')).errors,0);
  const r=validateCsv('id\n'+('x\n').repeat(510),{unique:[["id"]]});
  assert.deepEqual([r.warnings,r.issues.length,r.issuesOmitted],[509,500,9]);
  assert.equal(validateCsv('id\n').issues[0].code, "no_data");
});
test("CLI writes a JSON report and truthful process exit codes", () => {
  const base=[at("cli.cjs"),at("examples/sample.csv")];
  const example=spawnSync(process.execPath,[...base,at("examples/rules.json")],{encoding:"utf8"});
  assert.equal(example.status,1); assert.equal(JSON.parse(example.stdout).errors,2);
  const structural=spawnSync(process.execPath,base,{encoding:"utf8"});
  assert.equal(structural.status,0); assert.equal(JSON.parse(structural.stdout).warnings,0);
  const missing=spawnSync(process.execPath,[base[0],at("not-a-file.csv")],{encoding:"utf8"});
  assert.equal(missing.status,2); assert.match(missing.stderr,/FieldCheck:/);
});

