"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const root = path.join(__dirname,"..");
const preview = fs.readFileSync(path.join(root,"fieldcheck.html"),"utf8");
const { buildPreview } = require("../build-preview.cjs");
function boot() {
  const nodes=new Map();
  const blobData = [];
  const clicks=[];
  class El {
    constructor(tag){this.tag=tag;this.listeners={};this.value="";this.children=[];this.hidden=false;this.disabled=false;this.textContent="";this.files=[];}
    addEventListener(name,callback){ this.listeners[name]=callback; }
    replaceChildren(){ this.children=[]; }
    append(...nodes){ this.children.push(...nodes); }
    get cells(){return this.children;}
    click(){ if (this.tag==="a") clicks.push({href:this.href,download:this.download}); }
    remove(){}
    fire(name){ return this.listeners[name]?.(); }
  }
  const doc = { getElementById:(id)=>{
    if (!new RegExp('id="' + id + '"').test(preview)) return null;
    if (!nodes.has(id)) nodes.set(id,new El(id));
    return nodes.get(id);
  }, body:new El("body"), createElement: (tag) => new El(tag)};
  const context=vm.createContext({document:doc,Blob,TextDecoder,
    URL:{createObjectURL:(b)=>{blobData.push(b);return "blob:local-test";},revokeObjectURL:()=>{}},
    setTimeout:(cb)=>cb()});
  for (const match of preview.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(match[1],context);
  return {node:doc.getElementById, clicks, blobData};
}
test("distributed self-contained HTML matches build sources and covers inline assets with CSP hashes",()=>{
  assert.equal(preview,buildPreview());
  for (const match of preview.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)) {
    const digest=createHash("sha256").update(match[2]).digest("base64");
    assert.ok(preview.includes("sha256-"+digest));
  }
  assert.match(preview,/connect-src 'none'/);
  assert.doesNotMatch(preview,/<(?:script|link)[^>]+(?:src|href)=/i);
});
test("packaged button handlers validate the example, export JSON, invalidate and clear",async()=>{
  const {node,clicks,blobData}=boot();
  node("example").fire("click");
  assert.equal(node("csv").value,fs.readFileSync(path.join(root,"examples/sample.csv"),"utf8"));
  assert.deepEqual(JSON.parse(node("rules").value),require("../examples/rules.json"));
  node("check").fire("click");
  assert.match(node("status").textContent,/6 records.*2 errors; 2 warnings/);
  assert.equal(node("issues").children.length,4);
  assert.equal(node("export").disabled,false);
  node("export").fire("click");
  assert.equal(clicks[0].download,"fieldcheck-report.json");
  assert.equal(JSON.parse(await blobData[0].text()).errors,2);
  node("csv").fire("input");
  assert.equal(node("export").disabled,true);
  node("clear").fire("click");
  assert.equal(node("csv").value,"");
  assert.equal(node("rules").value,"{}");
});
test("packaged file input and invalid-rule flow do not leave stale results",async()=>{
  const {node}=boot();
  const bytes=new TextEncoder().encode("id,n\n1,12\n");
  node("file").files=[{size:bytes.length,arrayBuffer:async()=>bytes.buffer}];
  await node("file").fire("change");
  node("check").fire("click");
  assert.match(node("status").textContent,/1 records.*0 errors; 0 warnings/);
  node("rules").value="{not json";
  node("rules").fire("input");
  node("check").fire("click");
  assert.match(node("problem").textContent,/not valid JSON/);
  assert.equal(node("export").disabled,true);
});
