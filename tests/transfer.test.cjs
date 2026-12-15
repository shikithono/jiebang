const H=require('../src/core.js'), test=require('node:test'), assert=require('node:assert/strict');
const file=new File(['test'],'销售 100% #.xlsx');
const fail=()=>{throw new URIError('A URI supplied to the API was malformed')};
test('direct file survives entry errors and file list fallback',async()=>{
 for(const getAsFile of [()=>file,fail]){
  const result=await H.dropped({files:[file],items:[{kind:'string'},{kind:'file',getAsFile,webkitGetAsEntry:fail}]});
  assert.deepEqual(result,{items:[{file,path:file.name}],errors:[]});
 }
});
test('failed child does not lose readable siblings',async()=>{
 let entries=[{name:'bad',isFile:true,file:fail},{name:file.name,isFile:true,file:ok=>ok(file)}];
 const directory={name:'目录',isDirectory:true,createReader:()=>({readEntries(ok){const batch=entries;entries=[];ok(batch)}})};
 const result=await H.dropped({items:[{kind:'file',webkitGetAsEntry:()=>directory}]});
 assert.equal(result.errors.length,1);
 assert.equal(result.items[0].path,'目录/'+file.name);
});
test('folder matching skips ambiguous and unrelated files',()=>{
 const items=['工作/甲/表.xlsx','工作/乙/表.xlsx','工作/报告.pdf','工作/私密.txt'].map(path=>({path}));
 assert.deepEqual(H.matchFiles(['甲/表.xlsx','表.xlsx','报告.pdf','遗漏.pdf'],items),{
 matches:[items[0],items[2]],ambiguous:['表.xlsx'],missing:['遗漏.pdf']});
});
test('path list preserves relative names only',()=>{
 const notes=H.portableNotes(['【所需文件】','C:/Users/test/表.xlsx','/Users/test/稿.pdf','file:///Users/test/a%20b.csv','本月/报告.html'].join('\n'));
 assert.deepEqual(H.fields(notes).required,['表.xlsx','稿.pdf','a b.csv','本月/报告.html']);
});
test('direct instructions and receiver use the same checkpoint',()=>{
 const prompt=H.directPrompt(['report']);
 assert.ok(prompt.includes(H.resumePrompt));
 assert.match(prompt,/HANDOFF.txt/);
 assert.doesNotMatch(prompt,/直接返回可复制/);
});
test('short handoff with no duplicate download instructions',()=>{
 const prompt=H.directPrompt(['chat','report']);
 assert.doesNotMatch(prompt,/下载入口|SHA256/);
 assert.ok(H.resumePrompt.length<45);
 assert.match(prompt,/文件卡片/);
 assert.match(prompt,/缺失项/);
});
test('standalone page uses relay mark and a single direct action',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 assert.match(html,/id="relay"/);
 assert.match(html,/id="autoPack"/);
 assert.doesNotMatch(html,/autoResume|drawPlane|id="flight"/);
});
test('distinguish renamed packages, normal ZIPs, encrypted and ambiguous names',async()=>{
 const z=await H.pack({kinds:['chat'],title:'简报',notes:'继续',files:[]});
 assert.equal(await H.packageKind(new File([z],'交给张经理.zip')),'ready');
 assert.equal(await H.packageKind(new File(['abc'],'handoff.zip')),'possible');
 assert.equal(await H.packageKind(new File(['abc'],'加密.jiebang')),'locked');
 const materials=await H.materialArchive({files:[{path:'报告.xlsx',read:()=>new Blob(['data'])}]});
 assert.equal(await H.packageKind(new File([materials],'报告.zip')),'');
});
