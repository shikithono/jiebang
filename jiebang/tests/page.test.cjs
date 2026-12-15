const fs=require('fs'), vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
class E{
 constructor(){Object.assign(this,{checked:false,hidden:false,children:[],value:'',dataset:{},firstChild:{},lastChild:{},classList:{toggle(){},contains(){return false},add(){},remove(){}}})}
 getAttribute(){} setAttribute(){} removeAttribute(){} click(){} focus(){} remove(){} append(...a){this.children.push(...a)} add(o){if(!this.children.length)this.value=o.value;this.append(o)} replaceChildren(...a){this.children=a} querySelector(){return new E()}
}
const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new E()]));
const get=id=>{assert.ok(ids.has(id),'Missing '+id);return ids.get(id)};
const isEn=process.env.JB_LANGUAGE==="en";
const document={documentElement:{},createTreeWalker:()=>({nextNode:()=>false}),querySelector:()=>new E(),getElementById:get,createElement:()=>new E(),body:new E(),createDocumentFragment:()=>new E(),querySelectorAll:()=>[]};
let clip,packed;
const env=vm.createContext({location:{hash:isEn?"#en":"#zh"},document,Option:class{constructor(t,v){this.value=v}},window:{addEventListener(){},scrollTo(){}},navigator:{clipboard:{writeText:async t=>clip=t}},Blob,TextEncoder,TextDecoder,DataView,Uint8Array,Uint32Array,URL:{createObjectURL:b=>{packed=b;return 'blob:test'},revokeObjectURL(){}},setTimeout:()=>0,clearTimeout(){},console,drawIcon(){},drawPlane(){}});
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach(s=>new vm.Script(s));
vm.runInContext(scripts[0],env);vm.runInContext(scripts[2],env);
(async()=>{
 await get('autoPack').onclick();assert.match(clip,/handoff.zip/);
 assert.equal(get('manualPreview').hidden,true);
 assert.doesNotMatch(clip,/JIEBANG_START/);
 if(isEn)assert.match(clip,/Prepare a handoff/);
 get('carry').checked=true;
 await get('autoPack').onclick();
 assert.ok(clip.includes(fs.readFileSync(require('path').join(__dirname,'../skills/jiebang/SKILL.md'),'utf8').trim()));
 get('manualButton').onclick();
 assert.equal(get('manualPreview').hidden,false);
 assert.equal(get('download').hidden,true);
 get('notes').value='【任务】月度报告\n【所需文件】\n销售.xlsx';get('notes').oninput();
 assert.equal(get('findPanel').hidden,false);
 const f=new File(['test'],'销售.xlsx');Object.defineProperty(f,'webkitRelativePath',{value:'资料/销售.xlsx'});
 await get('matchFolder').onchange({target:{files:[f,new File(['secret'],'private.pdf')]}});
 assert.equal(get('findPanel').hidden,true);
 assert.equal(get('copySend').hidden,true);
 await get('download').onclick();assert.ok(packed instanceof Blob,get('notice').textContent);
 const task=await require('../src/core.js').unpack(packed);
 assert.equal(task.hasBootstrap,true);assert.deepEqual(task.files.map(f=>f.path),['资料/销售.xlsx']);assert.equal(get('copySend').hidden,false);
 await get('copySend').onclick();assert.match(clip,/HANDOFF.txt/);
 await get('files').onchange({target:{files:[new File([packed],'改过名字.zip')]}});
 assert.equal(get('existing').hidden,false);
 assert.equal(get('manualPreview').hidden,true);
 assert.equal(get('useExisting').hidden,false);
 get('dismissExisting').onclick();
 assert.equal(get('manualPreview').hidden,false);
 assert.equal(vm.runInContext('files.size',env),1);
 assert.ok(get('notes').value.includes('月度报告'));
 get('backAuto').onclick();assert.equal(get('manualPreview').hidden,true);
 console.log('UI checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
