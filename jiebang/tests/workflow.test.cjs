const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../src/core.js');

const base = {
  title:'季度回顾', from:'WorkBuddy', to:'Codex', kinds:['report','memory'],
  notes:'【任务】季度回顾\n【已完成】第一节\n【下一步】写第二节\n【所需文件】\n- 工作表.xlsx\n- 最新版.pptx',next:'',
  files:[
    {path:'材料/工作表.xlsx',role:'source',blob:new Blob(['xlsx'])},
    {path:'最新版.pptx',role:'draft',blob:new Blob(['pptx'])}
  ]
};

test('extract file requirements and next step, preserve manual overrides',()=>{
  const parsed=H.fields(base.notes);
  assert.deepEqual(parsed,{title:'季度回顾',next:'写第二节',required:['工作表.xlsx','最新版.pptx']});
  assert.equal(H.fields('**下一步**：核对 2026 年的金额').next,'核对 2026 年的金额');
  assert.deepEqual(H.checks(base),[]);
  const partial={...base,files:base.files.slice(1)};
  assert.match(H.checks(partial)[0],/工作表.xlsx/);
  assert.match(H.handoffText({...base,next:'先核对源表'}),/优先于原说明中的下一步/);
});

test('relative files are checked without running HTML',()=>{
  const links=H.linkedFiles('项目/目录/index.html',
    '<img src="../图片/样例.png?v=1"><link href="./样式.css"><script src="https://cdn.example.com/app.js"></script><style>body{background:url(bg.png)}</style><img src="data:image/png;base64,abc">');
  assert.deepEqual(links,['项目/图片/样例.png','项目/目录/样式.css','项目/目录/bg.png']);
  assert.match(H.checks({...base,files:[...base.files,{path:'index.html',links}]}).join(' '),/样例.png/);
});

test('new handoffs can be edited and repacked without duplicating instructions',async()=>{
  const task={...base,next:'对比两份源表'};
  const imported=await H.unpack(await H.pack(task));
  assert.equal(H.handoffText(imported),H.handoffText(task));
  const restored=await Promise.all(imported.files.map(async f=>({...f,blob:await f.read()})));
  const reopened=await H.unpack(await H.pack({...imported,files:restored}));
  assert.equal(reopened.notes,task.notes);
  assert.equal(reopened.next,task.next);
  assert.equal(H.handoffText(reopened),H.handoffText(task));
  assert.equal(reopened.files[0].role,'source');
  const nextOnly={...base,notes:'',files:[],next:'起草简报'};
  assert.doesNotMatch(H.handoffText(await H.unpack(await H.pack(nextOnly))),/仅移交文件/);
});

test('password-protected package opens with the correct password and rejects wrong passwords or corruption', async()=>{
  const clear=await H.pack(base);
  const encrypted=await H.protect(clear,'example test passphrase');
  assert.equal(await H.isProtected(encrypted),true);
  assert.equal(await H.isProtected(clear),false);
  assert.equal(Buffer.from(await encrypted.arrayBuffer()).includes(Buffer.from('工作表.xlsx')),false);
  await assert.rejects(H.unlock(encrypted,'incorrect password'),/密码/);
  const restored=await H.unlock(encrypted,'example test passphrase');
  assert.deepEqual(await restored.arrayBuffer(),await clear.arrayBuffer());
  const bytes=new Uint8Array(await encrypted.arrayBuffer());
  bytes[bytes.length-1]^=1;
  await assert.rejects(H.unlock(new Blob([bytes]),'example test passphrase'),/文件已损坏/);
});

test('corrupt attachment blocks both individual and bulk downloads',async()=>{
  const packed=await H.pack(base);
  const damaged=Buffer.from(await packed.arrayBuffer());
  const offset=damaged.indexOf(Buffer.from('xlsxPK'));
  assert.ok(offset>0);damaged[offset]^=255;
  const reopened=await H.unpack(new Blob([damaged]));
  await assert.rejects(reopened.files[0].read(),/校验/);
  await assert.rejects(H.materialArchive(reopened),/校验/);
});
