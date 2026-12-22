#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const { TextDecoder } = require("node:util");
const { validateCsv } = require("./engine.js");
const args = process.argv.slice(2);
const help = "Usage: node cli.cjs samples.csv [rules.json]\nOutputs a JSON report on standard output.\nExit 0: no errors (warnings possible); 1: validation errors; 2: input/usage error.";
if (args.length === 1 && ["-h", "--help"].includes(args[0])) console.log(help);
else if (args.length < 1 || args.length > 2) { console.error(help); process.exitCode = 2; }
else {
  try {
    function load(path, cap) {
      const info = fs.statSync(path);
      if (!info.isFile()) throw new Error("Expected a regular file: " + path);
      if (info.size > cap) throw new Error("Input exceeds " + cap + " bytes: " + path);
      return new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(path));
    }
    const text = load(args[0], 5_000_000);
    const rules = args[1] ? JSON.parse(load(args[1], 100_000)) : {};
    const result = validateCsv(text, rules);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.errors ? 1 : 0;
  } catch (err) { console.error("FieldCheck: " + err.message); process.exitCode = 2; }
}

