'use strict';
const el = id => document.getElementById(id);
const selected = new Set(['chat']);
const files = new Map();
const agents = [
  'Codex', 'Claude Code', 'Antigravity', 'WorkBuddy', '豆包工作', '千问办公', 'ChatGPT', 'Gemini', '其他 AI'
];
const defaults = {
  chat: '对话交接',
  memory: '工作记忆',
  skill: '工作方法',
  report: '报告交接',
  other: '工作交接'
};
let incoming = null, mode = 'send', busy = false, dirty = false, demo = false, noticeTimer;
const notesField = el('notes'), nextField = el('next'), titleField = el('taskTitle');
const modal = el('modal');
function toast(message, error = false) {
  const box = el('notice');
  box.textContent = message;
  box.hidden = false;
  box.classList.toggle('error', error);
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => box.hidden = true, error ? 8500 : 3600);
}
function readable(e) {
  if (e?.name === 'EncodingError' || /URI supplied|Data URL/i.test(e?.message || ''))
    return '拖入的项目无法直接读取，请点「选文件」或从本机文件夹拖入。';
  if (e instanceof SyntaxError || e instanceof TypeError)
    return '无法读取这份材料，请确认文件完整，并选择接棒导出的原始交接包。';
  if (e?.name === 'NotReadableError' || e?.name === 'NotFoundError')
    return '文件可能已被移动或修改。请移除后重新选择。';
  return e.message || '文件读取失败，请重新选择。';
}
function bytes(n) {
  return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
}
function textNode(tag, text, css) {
  const elem = document.createElement(tag);
  elem.textContent = text;
  if (css)
    elem.className = css;
  return elem;
}
function icon(name) {
  const i = document.createElement('i');
  i.dataset.icon = name;
  return i;
}
function dialog({
  title,
  hint = '',
  text = '',
  confirm = '确定',
  cancel = true,
  password = '',
  help = false,
  manual = false
}) {
  el('modalTitle').textContent = title;
  el('helpBody').hidden = !help;
  el('modalHint').hidden = !hint;
  el('modalHint').textContent = hint;
  el('modalText').hidden = !text;
  el('modalText').value = text;
  el('confirm').textContent = confirm;
  el('cancel').hidden = !cancel;
  el('passwordFields').hidden = !password;
  el('again').hidden = password !== 'new';
  el('passwordError').hidden = true;
  el('password').value = el('repeatPassword').value = '';
  return new Promise(resolve => {
    function done(value) {
      modal.oncancel = null;
      modal.onkeydown = null;
      el('confirm').onclick = el('cancel').onclick = el('close').onclick = null;
      modal.close();
      el('password').value = el('repeatPassword').value = el('modalText').value = '';
      resolve(value);
    }
    el('confirm').onclick = () => {
      if (!password)
        return done(true);
      const value = el('password').value;
      let error = '';
      if (!value)
        error = '请输入密码。';
      else if (password === 'new' && value.trim().length < 8)
        error = '请至少输入 8 个字符。';
      else if (password === 'new' && value !== el('repeatPassword').value)
        error = '两次输入不一致，请重新核对。';
      if (error) {
        el('passwordError').textContent = error;
        el('passwordError').hidden = false;
        return;
      }
      done(value);
    };
    el('cancel').onclick = el('close').onclick = () => done(false);
    modal.oncancel = e => {
      e.preventDefault();
      done(false);
    };
    modal.onkeydown = e => {
      if (password && e.key === 'Enter' && e.target.tagName === 'INPUT') {
        e.preventDefault();
        if (password === 'new' && e.target === el('password'))
          el('repeatPassword').focus();
        else
          el('confirm').click();
      }
    };
    modal.showModal();
    if (manual)
      el('modalText').select();
    else if (password)
      el('password').focus();
    else
      el('confirm').focus();
  });
}
async function run(work) {
  if (busy)
    return;
  busy = true;
  const active = mode === 'send' ? el('sender') : el('receiver');
  active.inert = true;
  active.setAttribute('aria-busy', 'true');
  try {
    await work();
  } catch (e) {
    toast(readable(e), true);
  } finally {
    busy = false;
    active.inert = false;
    active.removeAttribute('aria-busy');
  }
}
async function copy(text, where) {
  try {
    await navigator.clipboard.writeText(text);
    toast(where);
    return true;
  } catch {
    await dialog({
      title: '手动复制',
      text,
      hint: '浏览器限制了自动复制。文字已选中，请使用系统的复制功能。',
      manual: true,
      confirm: '完成',
      cancel: false
    });
  }
}
async function previewText(text) {
  if (await dialog({
        title: '发给新 AI 的内容',
        text,
        confirm: '复制全文',
        hint: '复制的是文字。需要的附件请一并发给新 AI。'
      }))
    await copy(text, '已复制，请粘贴到新对话。');
}
function download(blob, name) {
  const link = document.createElement('a'), url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function safeName(title) {
  return title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 65) || '工作交接';
}
function nowLabel() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map(n => String(n).padStart(2, '0'))
      .join('.');
}
function fallbackTitle(parsed) {
  if (parsed.title)
    return parsed.title;
  const firstDraft = Array.from(files.values()).find(f => f.role === 'draft');
  const first = firstDraft || files.values().next().value;
  if (first)
    return first.path.split('/').pop().replace(/\.[^.]+$/, '').slice(0, 80);
  if (!notesField.value.trim() && !nextField.value.trim())
    return '';
  return selected.size === 1 ? defaults[[...selected][0]] : '工作交接';
}
function snapshot(parsed = Handoff.fields(notesField.value)) {
  return {
    title: titleField.value.trim() || fallbackTitle(parsed) || '工作交接',
    kinds: [...selected],
    from: el('from').value,
    to: el('to').value,
    bootstrap: el('carry').checked ? bundledSkill : '',
    notes: Handoff.portableNotes(notesField.value.trim()),
    next: nextField.value.trim(),
    files: [...files.values()]
  };
}
function hasContent(task) {
  return !!(task.files.length || task.notes || task.next);
}
function hasDraft() {
  return hasContent(snapshot()) || !!titleField.value.trim();
}
function validated() {
  const task = snapshot();
  if (!hasContent(task)) {
    notesField.focus();
    toast('请粘贴一段说明，写下下一步，或加入一个文件。', true);
    return;
  }
  return task;
}
function showChecks(id, task) {
  const messages = Handoff.checks(task), dest = el(id);
  dest.replaceChildren(...messages.map(t => textNode('p', t)));
  dest.hidden = !messages.length;
}
function summaryLine(label, value) {
  const div = document.createElement('div');
  div.append(textNode('span', label), textNode('b', value));
  return div;
}
let manualMode = false, saveAsPackage = false, existing = [];
function showRoute(manual) {
  manualMode = manual;
  const hasPackage = existing.length > 0;
  el('existing').hidden = !hasPackage;
  el('editor').hidden = hasPackage;
  for (const id of ['manual', 'manualPreview', 'backAuto', 'sample']) el(id).hidden = hasPackage || !manual;
  for (const id of ['automatic', 'steps']) el(id).hidden = hasPackage || manual;
  el('manualButton').textContent = hasDraft() ? '继续手动草稿 →' : '手动整理 →';
}
function render() {
  showRoute(manualMode);
  const parsed = Handoff.fields(notesField.value);
  const task = snapshot(parsed), count = task.files.length;
  for (const btn of el('choices').children) {
    const on = selected.has(btn.dataset.key);
    if (btn.getAttribute('aria-pressed') !== String(on)) {
      btn.setAttribute('aria-pressed', String(on));
      drawIcon(btn.querySelector('i'));
    }
  }
  const source = task.from === '原来的 AI' ? '原对话' : task.from + ' 的原对话';
  el('askHint').textContent = '可直接粘贴对话，或把整理提问发到' + source + '，再粘贴回复。';
  const pending = Handoff.matchFiles(parsed.required, task.files).missing;
  el('findPanel').hidden = !pending.length;
  el('matchTitle').textContent = '还有 ' + pending.length + ' 份材料待添加';
  el('kindLabel').textContent = task.kinds.map(k => Handoff.types[k][0]).join(' · ');
  titleField.placeholder = fallbackTitle(parsed) || '给这次交接起个名字';
  nextField.placeholder =
      parsed.next ? ('已识别：' + parsed.next.split('\n')[0]) : '有新要求？在这里告诉接手的 AI';
  el('snippet').textContent = task.notes ||
      (count         ? '已加入工作文件，可补充说明或直接交接。' :
           task.next ? '' :
                       '写下进度或拖入文件，在这里预览交接内容。');
  const next = task.next || parsed.next;
  el('priority').hidden = !next;
  el('nextPreview').textContent = next;
  const total = task.files.reduce((n, f) => n + f.blob.size, 0);
  el('stat').textContent = task.notes.length + task.next.length + ' 字 · ' + count + ' 个文件' +
      (count ? ' · ' + bytes(total) : '');
  el('checklist').replaceChildren();
  for (const [role, label] of Object.entries(Handoff.roles)) {
    const ofRole = task.files.filter(f => f.role === role);
    if (ofRole.length)
      el('checklist')
          .append(summaryLine(
              label,
              ofRole[0].path.split('/').pop() + (ofRole.length > 1 ? ' 等 ' + ofRole.length + ' 份' : '')));
  }
  el('attachments').hidden = !count;
  el('fileCount').textContent = count + ' 个文件 · ' + bytes(total);
  el('materialHint').textContent = selected.has('report') ? '带上最新稿和源表' :
      selected.has('skill')                               ? '可以加入整套技能和模板' :
                                                            '也可以只交接文字';
  showChecks('checks', task);
  const bundleFirst = !!count || saveAsPackage || el('lock').checked;
  el('download').hidden = el('encryptOption').hidden = !bundleFirst;
  el('saveText').hidden = bundleFirst || !hasContent(task);
  el('copySend').disabled = !hasContent(task);
  el('copySend').hidden = bundleFirst && (el('success').hidden || el('lock').checked);
  const downloadFirst = bundleFirst && (el('success').hidden || el('lock').checked);
  el('copySend').lastChild.textContent = '复制给新 AI 的话';
  const highlightChanged = el('delivery').classList.contains('withFiles') !== downloadFirst;
  el('delivery').classList.toggle('withFiles', downloadFirst);
  el('copySend').className = 'wide ' + (downloadFirst ? 'outline' : 'primary');
  el('download').className = 'wide ' + (downloadFirst ? 'primary' : 'outline');
  el('download').lastChild.textContent = !el('success').hidden ? '再次下载' :
      el('lock').checked                                       ? '下载加密交接包' :
                                                                 '下载交接包';
  if (highlightChanged)
    for (const id of ['copySend', 'download']) drawIcon(el(id).querySelector('i'));
  el('guide').textContent = el('lock').checked ? '只有下载的交接包会加密。复制的文字为明文。' :
      bundleFirst ? (el('success').hidden ? '只需打包一次。下载后，把 ZIP 和接手说明一起发给新 AI。' :
                                            '把 ZIP 和这句话一起发给新 AI。') :
                    '同一台电脑上，复制后粘贴到新对话即可。';
  el('sample').lastChild.textContent = demo ? '退出示例' : '试用示例';
}
function changed() {
  el('matchResult').hidden = true;
  dirty = true;
  el('success').hidden = true;
  render();
}
function switchMode(next) {
  mode = next;
  const send = next === 'send';
  el('sendTab').setAttribute('aria-pressed', String(send));
  el('receiveTab').setAttribute('aria-pressed', String(!send));
  el('sender').hidden = !send;
  el('receiver').hidden = send;
  el('headline').firstChild.textContent = send ? '换个 AI，' : '打开交接包，';
  el('headline').lastElementChild.textContent = send ? '接着做。' : '继续工作。';
  el('subhead').textContent = send ? '把聊过的事、做了一半的报告和下一步，一起交给新 AI。' :
                                     '查看上次的进度，把说明和工作文件交给新 AI。';
  if (send)
    render();
  else
    document.querySelectorAll('#receiver i[data-icon]').forEach(drawIcon);
  window.scrollTo({top: 0});
}
function fileRows(node, items, receiving) {
  node.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const li = document.createElement('li'), name = item.path.split('/').pop();
    const ext = name.includes('.') ? name.split('.').pop().toUpperCase().slice(0, 5) : 'FILE';
    const tag = textNode('span', ext, 'filetag ' + item.role);
    const info = textNode('span', item.path, 'fileinfo');
    const size = receiving ? item.size : item.blob.size;
    info.append(textNode('small', bytes(size) + (receiving ? ' · ' + Handoff.roles[item.role] : '')));
    li.append(tag, info);
    if (!receiving) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', name + ' 的用途');
      for (const [role, label] of Object.entries(Handoff.roles)) select.add(new Option(label, role));
      select.value = item.role;
      select.onchange = () => {
        item.role = select.value;
        tag.className = 'filetag ' + item.role;
        changed();
      };
      li.append(select);
    }
    const btn = textNode('button', receiving ? '保存' : '移除', receiving ? 'action' : 'subtle');
    btn.setAttribute('aria-label', btn.textContent + ' ' + item.path);
    btn.onclick = () => {
      if (receiving)
        return run(async () => {
          download(await item.read(), name);
          toast('已开始保存 ' + name);
        });
      files.delete(item.path);
      li.remove();
      changed();
    };
    li.append(btn);
    fragment.append(li);
  }
  node.append(fragment);
}
function isSkipped(path) {
  return path.split('/').some(
      (p, i, a) =>
          p.startsWith('.') || (i < a.length - 1 && ['node_modules', '__pycache__', 'venv'].includes(p)));
}
async function inspectWebFiles(items, refresh) {
  for (const item of items) {
    if (!/\.html?$/i.test(item.path) || item.links)
      continue;
    try {
      const file = item.blob || await item.read();
      item.links = Handoff.linkedFiles(item.path, await file.slice(0, 4 * 1024 * 1024).text());
    } catch {
      item.links = [];
    }
  }
  refresh();
}
async function routeFiles(items) {
  const ordinary = [], packages = [];
  for (const item of items) {
    const kind = await Handoff.packageKind(item.file);
    if (kind)
      packages.push({...item, kind});
    else
      ordinary.push(item);
  }
  existing = packages;
  if (ordinary.length) {
    manualMode = true;
    addFiles(ordinary);
  }
  if (packages.length) {
    const one = packages.length === 1, kind = packages[0].kind;
    const ready = one && kind === 'ready', locked = one && kind === 'locked';
    el('existingTitle').textContent = ready ? '已有交接包，直接发给新 AI' :
        locked                              ? '这份交接包需要解密' :
        one                                 ? '这可能是一份交接包' :
                                              '发现多份可能的交接包';
    el('existingFiles').textContent = packages.map(x => x.path).join('、');
    el('existingGuide').textContent =
        (ready ?
             '已找到 HANDOFF.txt。请在新对话中附上原 ZIP，再粘贴下面这句话。这里只识别目录，尚未核对附件内容。' :
             locked ? '用「打开已有包」输入密码，查看说明和附件。' :
                      '请先查看压缩包。已有交接说明就直接传给新 AI，无需再次打包。') +
        (hasDraft() ? ' 其他材料仍在手动草稿里，交接包未加入草稿。' : '');
    el('useExisting').hidden = !ready && !locked;
    el('useExisting').textContent = locked ? '打开并解密' : '复制给新 AI 的话';
    el('dismissExisting').textContent = manualMode ? '返回手动整理' : '返回首页';
    el('asFile').hidden = !one || kind !== 'possible';
    window.scrollTo({top: 0});
  }
  showRoute(manualMode);
}
el('useExisting').onclick = () => {
  const item = existing[0];
  if (item?.kind === 'locked') {
    existing = [];
    showRoute(manualMode);
    switchMode('receive');
    run(() => openPackage(item.file));
  } else if (item?.kind === 'ready')
    copy(Handoff.resumePrompt, '已复制，请与原 ZIP 一起发给新 AI。');
};
el('dismissExisting').onclick = () => {
  existing = [];
  showRoute(manualMode)
};
el('asFile').onclick = () => {
  const ordinary = existing.filter(x => x.kind === 'possible');
  existing = existing.filter(x => x.kind !== 'possible');
  showRoute(true);
  addFiles(ordinary);
};
el('saveText').onclick = () => {
  saveAsPackage = true;
  render()
};
el('manualButton').onclick = () => {
  showRoute(true);
  render()
};
el('backAuto').onclick = () => {
  showRoute(false);
  el('postCopy').hidden = true
};
function addFiles(items) {
  const errors = [], register = Handoff.pathRegistry();
  let size = 0;
  for (const item of files.values()) {
    register(item.path);
    size += item.blob.size;
  }
  let added = 0;
  for (const {file, path} of items) {
    try {
      if (path.includes('/') && isSkipped(path))
        throw Error('隐藏项或缓存：' + path);
      const clean = Handoff.cleanPath(path);
      if (size + file.size > Handoff.limit || files.size >= Handoff.maxFiles)
        throw Error('超出单包容量，请分批交接：' + path);
      register(clean);
      files.set(clean, {path: clean, blob: file, role: Handoff.inferRole(clean)});
      size += file.size;
      added++;
    } catch (e) {
      errors.push(e.message);
    }
  }
  fileRows(el('fileList'), files.values(), false);
  el('skipped').hidden = !errors.length;
  el('skipped').textContent = '已跳过 ' + errors.length + ' 项。' + errors.slice(0, 3).join('。');
  if (added) {
    changed();
    toast('已加入 ' + added + ' 个文件。');
    inspectWebFiles([...files.values()], () => showChecks('checks', snapshot()));
  }
}
function installDrop(node, onDrop) {
  node.ondragover = e => {
    e.preventDefault();
    node.classList.add('over');
  };
  node.ondragleave = () => node.classList.remove('over');
  node.ondrop = e => {
    e.preventDefault();
    node.classList.remove('over');
    onDrop(e.dataTransfer);
  };
}
async function dropMaterials(dt) {
  const {items, errors} = await Handoff.dropped(dt);
  if (!items.length)
    showRoute(true);
  if (items.length)
    await routeFiles(items);
  else if (!errors.length)
    errors.push('没有收到可读取的文件。请从桌面或下载文件夹拖入，或点「选文件」。');
  if (errors.length) {
    const warning = el('skipped');
    const existing = items.length && !warning.hidden ? warning.textContent : '';
    warning.textContent = [existing, ...errors.slice(0, 3)].filter(Boolean).join(' ');
    warning.hidden = false;
  }
}
async function matchFolder(input) {
  const task = snapshot();
  const pending = Handoff.matchFiles(Handoff.fields(task.notes).required, task.files).missing;
  const items = [...input.files]
                    .filter(file => !isSkipped(file.webkitRelativePath || file.name))
                    .map(file => ({file, path: file.webkitRelativePath || file.name}));
  input.value = '';
  if (!items.length)
    return;
  const result = Handoff.matchFiles(pending, items);
  const before = files.size;
  if (result.matches.length)
    await routeFiles(result.matches);
  const lines = ['已加入 ' + (files.size - before) + ' 份清单文件。'];
  if (result.ambiguous.length)
    lines.push('存在同名文件，请手动选取：' + result.ambiguous.join('、'));
  if (result.missing.length)
    lines.push('未找到 ' + result.missing.length + ' 份，可再选其他文件夹。');
  el('matchResult').textContent = lines.join(' ');
  el('matchResult').hidden = false;
}
function selectAgent(id, value) {
  const select = el(id);
  select.value = value;
  if (select.selectedIndex < 0)
    select.selectedIndex = 0;
}
function fill(task) {
  el('matchResult').hidden = true;
  notesField.value = task?.notes || '';
  titleField.value = (task?.title || '').slice(0, 80);
  nextField.value = task?.next || '';
  el('nextOption').open = !!nextField.value;
  manualMode = true;
  saveAsPackage = false;
  existing = [];
  selected.clear();
  for (const k of task?.kinds?.length ? task.kinds : ['chat']) selected.add(k);
  selectAgent('from', task?.from || '原来的 AI');
  selectAgent('to', task?.to || '新的 AI');
  el('platforms').open = false;
  files.clear();
  for (const f of task?.files || []) files.set(f.path, f);
  el('skipped').hidden = el('success').hidden = true;
  el('carry').checked = !!task?.hasBootstrap;
  el('lock').checked = !!task?.protected;
  fileRows(el('fileList'), files.values(), false);
  dirty = !!task;
  demo = false;
  render();
}
function sample() {
  const csv = '月份,华东,华南\r\n4月,120,96\r\n5月,132,108\r\n6月,150,120\r\n';
  const draft =
      '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>二季度销售简报</title><style>body{font:18px/1.8 system-ui;margin:10% auto;max-width:720px;padding:20px;color:#19305a}h1{border-bottom:3px solid #3255dc}</style><h1>二季度销售简报</h1><p>4 至 6 月，两区销售总额由 216 万元升至 270 万元。</p><h2>各区月度趋势</h2><p>待补充双折线图及一句结论。</p><small>演示数据，单位为万元。</small></html>';
  return {
    title: '二季度销售简报',
    from: 'WorkBuddy',
    to: 'Codex',
    kinds: ['report', 'memory'],
    notes: [
      '【目标】为例会制作一页 HTML 销售简报。', '【已完成】已写好开头，核对了 4 月和 6 月的合计。',
      '【重要约定】金额单位用万元。华东用蓝色，华南用橙色。', '【所需文件】', '销售数据.csv', '简报草稿.html'
    ].join('\n'),
    next: '用源表补上两个区域 4 至 6 月的销售趋势图，再写一句结论。',
    files: [
      {path: '销售数据.csv', role: 'source', blob: new Blob(['\ufeff', csv])},
      {path: '简报草稿.html', role: 'draft', blob: new Blob([draft])}
    ]
  };
}
async function allowReplace() {
  if (!hasDraft() || (demo && !dirty))
    return true;
  return dialog({
    title: '替换当前草稿？',
    hint: '当前的说明和文件将被替换。如果需要保留，请先取消并下载交接包。',
    confirm: '替换草稿'
  });
}
function showReceived(task) {
  incoming = task;
  el('bundledInfo').hidden=!task.hasBootstrap;
  el('openPanel').hidden = true;
  el('incoming').hidden = false;
  el('incomingTitle').textContent = task.title;
  el('receivedKind').textContent = task.kinds.map(k => Handoff.types[k][0]).join(' · ') || '工作交接';
  const next = task.next || Handoff.fields(task.notes).next;
  el('incomingNext').hidden = !next;
  el('incomingAction').textContent = next;
  el('incomingNotes').textContent = task.notes;
  el('attachStep').hidden = !task.files.length;
  el('incomingCount').textContent = '工作文件 · ' + task.files.length;
  fileRows(el('incomingFiles'), task.files, true);
  el('receiveGuide').textContent = task.files.length ?
      '把下面的文字粘贴到新对话。请先附上需要的材料，再一起发送。' :
      '把接手指令和说明一起粘贴到新对话，即可继续。';
  showChecks('receiveWarnings', task);
  inspectWebFiles(task.files, () => {
    if (incoming === task)
      showChecks('receiveWarnings', task);
  });
  document.querySelectorAll('#receiver i[data-icon]').forEach(drawIcon);
}
async function openPackage(file) {
  if (!file)
    return;
  const encrypted = await Handoff.isProtected(file);
  let blob = file;
  if (encrypted) {
    let hint = '请输入发送方设置的密码，文件只在本机解密。';
    for (;;) {
      const password = await dialog({title: '打开加密交接包', password: 'open', hint, confirm: '解锁'});
      if (!password)
        return;
      try {
        blob = await Handoff.unlock(file, password);
        break;
      } catch (e) {
        if (!e.message.startsWith('密码不正确'))
          throw e;
        hint = e.message;
      }
    }
  }
  const task = await Handoff.unpack(blob);
  task.protected = encrypted;
  showReceived(task);
}
async function startDownload() {
  const task = validated();
  if (!task)
    return;
  const locked = el('lock').checked;
  let password;
  if (locked) {
    if (task.files.reduce((n, f) => n + f.blob.size, 0) > Handoff.protectedLimit)
      throw Error('加密包最多 64 MiB，请减少附件或分批交接。');
    password = await dialog({
      title: '设置交接密码',
      password: 'new',
      hint: '至少 8 个字符。请把密码另行告诉接收方。接棒无法找回密码。',
      confirm: '加密并下载'
    });
    if (!password)
      return;
  }
  el('success').hidden = true;
  toast('正在整理交接包…');
  let blob = await Handoff.pack(task);
  if (locked)
    blob = await Handoff.protect(blob, password);
  const name = locked ? 'handoff-encrypted.jiebang' :
                        'handoff-' + new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14) + '.zip';
  download(blob, name);
  el('success').textContent = locked ? '将加密文件发到新设备，在接棒中点「打开已有包」，输入密码打开。' :
                                       '把 ZIP 发到新对话，再说「请读 HANDOFF.txt，接着做」。';
  if(!locked && task.bootstrap)el('success').textContent='已附接棒 Skill。把 ZIP 和「复制给新 AI 的话」一起发送，首次接收时即可请求安装。';
  el('success').hidden = false;
  render();
  dirty = false;
  toast('交接包已生成，请查看浏览器下载列表。');
}
function appendText(value) {
  if (!value.trim()) {
    toast('没有找到可用的文字。', true);
    return;
  }
  notesField.value = [notesField.value.trim(), value.trim()].filter(Boolean).join('\n\n');
  changed();
  notesField.scrollTop = notesField.scrollHeight;
  toast('文字已加入交接说明。');
}
for (const [k, [name]] of Object.entries(Handoff.types)) {
  const btn = document.createElement('button');
  btn.className = 'choice';
  btn.dataset.key = k;
  btn.append(icon(k), textNode('span', name));
  btn.onclick = () => {
    if (selected.has(k)) {
      if (selected.size === 1) {
        toast('至少选一项。可以先选其他内容，再取消这一项。');
        return;
      }
      selected.delete(k);
    } else
      selected.add(k);
    el('postCopy').hidden = true;
    changed();
  };
  el('choices').append(btn);
}
for (const [id, label] of [['from', '原来的 AI'], ['to', '新的 AI']]) {
  for (const a of [label, ...agents]) el(id).add(new Option(a, a));
  el(id).onchange = changed;
}
el('sendTab').onclick = () => {
  if (!busy)
    switchMode('send');
};
el('receiveTab').onclick = () => {
  if (!busy)
    switchMode('receive');
};
el('help').onclick = () => {
  if (!busy)
    dialog({title: '第一次用接棒', help: true, confirm: '知道了', cancel: false});
};
el('sample').onclick = () => run(async () => {
  if ((!demo || dirty) && !await allowReplace())
    return;
  if (demo) {
    fill(null);
    return;
  }
  fill(sample());
  demo = true;
  dirty = false;
  render();
  toast('已载入演示数据，可以直接下载并试着接收。');
});
el('reset').onclick = () => run(async () => {
  if (!hasDraft() || await dialog({
        title: '清空这份交接？',
        hint: '会清除本页的文字和附件选择，电脑上的原文件会保留。',
        confirm: '清空'
      }))
    fill(null);
});
el('autoPack').onclick = async () => {
  if (await copy(Handoff.directPrompt([...selected],el('carry').checked ? bundledSkill : ''), '请发到原对话，让原 AI 创建 ZIP。'))
    el('postCopy').hidden = false;
};
el('matchButton').onclick = () => el('matchFolder').click();
el('matchFolder').onchange = e => run(() => matchFolder(e.target));
el('copySource').onclick = () => copy(Handoff.sourcePrompt([...selected]), '已复制，请发到原来的 AI 对话。');
el('copySend').onclick = () => {
  const task = validated();
  if (!task)
    return;
  if ((files.size || saveAsPackage) && !el('lock').checked)
    return copy(el('carry').checked ? Handoff.installPrompt : Handoff.resumePrompt, '请把下载的 ZIP 和这段话一起发给新 AI。');
  return copy(Handoff.handoffText(task), '文字已复制，请粘贴到新对话。');
};
el('copyReceive').onclick = () => copy(Handoff.handoffText(incoming), '已复制接手指令和说明。');
el('preview').onclick = () => {
  const task = validated();
  if (task)
    previewText(Handoff.handoffText(task));
};
el('receivePreview').onclick = () => previewText(Handoff.handoffText(incoming));
el('paste').onclick = async () => {
  try {
    appendText(await navigator.clipboard.readText());
  } catch {
    notesField.focus();
    toast('请在说明框中按 Ctrl + V 或 ⌘ + V 粘贴。');
  }
};
for (const field of [notesField, nextField, titleField]) field.oninput = changed;
el('carry').onchange=()=>{el('postCopy').hidden=true; changed()};
el('copyInstall').onclick=()=>copy(Handoff.installPrompt,'请把下载的 ZIP 和这段话一起发给新 AI。');
el('language').onclick=()=>{
  if(hasDraft() || incoming) {
    if(!window.confirm('切换语言会清空本页内容。已保存并继续切换？'))return;
  }
  dirty=false;
  history.replaceState(null,'',english?'#zh':'#en');
  location.reload();
};
el('lock').onchange = changed;
el('download').onclick = () => run(startDownload);
el('reuse').onclick = () => run(async () => {
  if (!await allowReplace())
    return;
  const restored = [];
  for (const f of incoming.files)
    restored.push({path: f.path, role: f.role, links: f.links, blob: await f.read()});
  fill({...incoming, files: restored});
  switchMode('send');
  toast('材料已带回，修改进度后可以再次交接。');
});
el('saveAll').onclick = () => run(async () => {
  if (incoming.protected &&
      !await dialog(
          {title: '另存为普通 ZIP？', hint: '保存后的材料可直接解压，无需密码。', confirm: '保存材料'}))
    return;
  download(await Handoff.materialArchive(incoming), '材料-' + safeName(incoming.title) + '.zip');
  toast('已打包全部材料，解压后可保留文件夹结构。');
});
for (const [button, input] of [
         ['pickFiles', 'files'], ['pickFolder', 'folders'], ['readText', 'textFile'],
         ['pickPackage', 'package'], ['changePackage', 'package']]) {
  el(button).onclick = () => el(input).click();
}
for (const id of ['files', 'folders'])
  el(id).onchange = e => {
    const items = [...e.target.files].map(file => ({file, path: file.webkitRelativePath || file.name}));
    e.target.value = '';
    if (items.length)
      return run(() => routeFiles(items));
  };
el('textFile').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f)
    run(async () => {
      if (f.size > Handoff.maxText)
        throw Error('文本超过 4 MiB，请作为附件带走。');
      appendText(await f.text());
    });
};
el('package').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f)
    run(() => openPackage(f));
};
el('receiveSample').onclick = () => run(async () => openPackage(await Handoff.pack(sample())));
installDrop(el('drop'), dt => run(() => dropMaterials(dt)));
installDrop(el('receiveDrop'), dt => {
  if (dt.files.length === 1) {
    const file = dt.files[0];
    run(() => openPackage(file));
  } else
    toast('一次只能打开一个交接包。', true);
});
window.addEventListener('dragover', e => {
  if (e.dataTransfer.types.includes('Files'))
    e.preventDefault();
});
window.addEventListener('drop', e => {
  if (!e.dataTransfer.types.includes('Files') || e.defaultPrevented)
    return;
  e.preventDefault();
  if (modal.open || busy)
    return;
  if (mode === 'send')
    run(() => dropMaterials(e.dataTransfer));
  else if (e.dataTransfer.files.length === 1) {
    const file = e.dataTransfer.files[0];
    run(() => openPackage(file));
  } else
    toast('一次只能打开一个交接包。', true);
});
window.addEventListener('beforeunload', e => {
  if (dirty && hasDraft()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
el('dateLabel').textContent = nowLabel();
document.querySelectorAll('i[data-icon]').forEach(drawIcon);

render();
