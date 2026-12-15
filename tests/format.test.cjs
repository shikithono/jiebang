const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../src/core.js');

const task = {title:'月度销售报告', kinds:['report','memory','skill','chat'], from:'WorkBuddy', to:'Codex', notes:'先核对源表，再补第二张图。',files:[]};
const binary = Uint8Array.of(80,75,0,254,255,13,10);
test('round trip includes original binary bytes, nested paths and empty files', async () => {
  const files=['季度/演示.pptx','数据/原表.xlsx','版本/草稿.html','定稿.pdf','模板/SKILL.md'].map(path=>({path,blob:new Blob([binary])}));
  files.push({path:'空文件.txt',blob:new Blob([])});
  const packed=await H.pack({...task,files}), unpacked=await H.unpack(packed);
  assert.equal(unpacked.title,task.title);
  assert.deepEqual(unpacked.kinds,task.kinds);
  assert.deepEqual(unpacked.files.map(f=>f.path),files.map(f=>f.path));
  for(let i=0;i<files.length;i++) assert.deepEqual(await (await unpacked.files[i].read()).arrayBuffer(),await files[i].blob.arrayBuffer());
  assert.match(unpacked.notes,/先核对源表/);
});
test('text-only, files-only and empty handoffs',async()=>{
  assert.equal((await H.unpack(await H.pack(task))).files.length,0);
  const f=await H.unpack(await H.pack({...task,notes:'',files:[{path:'简报.pdf',blob:new Blob([binary])}]}));
  assert.match(f.notes,/仅移交文件/);
  await assert.rejects(H.pack({...task,notes:''}));
});
test('folder collisions and reserved names',()=>{
  const add=H.pathRegistry();add('部门/报告.pdf');
  for(const p of ['部门','部门/报告.PDF','部门/报告.pdf/元素'])assert.throws(()=>add(p));
  for(const p of ['../文件','x/../y','C:/x','/abs','CON.txt','a\\b'])assert.throws(()=>H.cleanPath(p));
});
test('damage, missing metadata and unrelated ZIP',async()=>{
  await assert.rejects(H.unpack(new Blob(['not a package'])));
  const buf=Buffer.from(await (await H.pack(task)).arrayBuffer());buf[buf.indexOf(Buffer.from(task.notes))]^=255;
  await assert.rejects(H.unpack(new Blob([buf])),/校验/);
});
test('prompts reflect each selected work type',()=>{
  assert.match(H.sourcePrompt(['report']),/最新草稿/);assert.doesNotMatch(H.sourcePrompt(['memory']),/最新草稿/);
  assert.match(H.targetPrompt(['skill']),/所需材料/);
});
