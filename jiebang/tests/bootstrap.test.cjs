const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../src/core.js');
test('first-use bundle restores Chinese HTML references separately from the skill',async()=>{
 const fixture=fs.readFileSync(path.join(__dirname,'../examples/handoff-demo.zip'));
 const task=await H.unpack(new Blob([fixture]));
 assert.equal(task.hasBootstrap,true);
 assert.equal(task.files.length,3);
 const content=new Map();
 for(const f of task.files) content.set(f.path,await (await f.read()).text());
 for(const [,url] of content.get('月报.html').matchAll(/href="([^"]+)"/g)) assert.ok(content.has(url));
 assert.match(task.next,/核对/);
 assert.match(content.get('月报.html'),/待核对/);
 assert.equal(content.get('数据/通话.csv').trim().split('\n').length,1);
});
test('English brief recognises task, next and files',()=>{
 const parsed=H.fields('[Task] Report\n[Next] Verify inputs\n[Files]\nsales.csv');
 assert.equal(parsed.title,'Report');assert.deepEqual(parsed.required,['sales.csv']);assert.equal(parsed.next,'Verify inputs');
});
