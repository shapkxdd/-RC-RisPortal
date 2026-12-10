import { CONFIG } from './config.js';
import { Project, LIBS } from './project.js';
import { Editor } from './editor.js';
import { Windows } from './windows.js';
import { createRunner } from './runner.js';

const $ = id => document.getElementById(id);
const tg = window.Telegram && window.Telegram.WebApp;
try {
  if (tg) { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    if (tg.setHeaderColor) tg.setHeaderColor('#16171b'); if (tg.setBackgroundColor) tg.setBackgroundColor('#16171b'); }
} catch (e) {}

const q = new URLSearchParams(location.search).get('lib');
const lib = LIBS[q] ? q : 'aiogram';
const project = new Project(lib);
const editor = new Editor(project, lib);
const statusLib = document.getElementById('statusLib');
if (statusLib) statusLib.textContent = `Python · ${LIBS[lib]?.name || lib} · Telegram Bots`;
const wins = new Windows();
const openLink = u => { try { if (tg && tg.openLink) return tg.openLink(u); } catch (e) {} window.open(u, '_blank'); };

let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2200); }
$('scroller').addEventListener('click', () => $('ta').focus());
$('fsUp').onclick = () => editor.setFont(editor.fs + 1);
$('fsDown').onclick = () => editor.setFont(editor.fs - 1);
$('undoBtn').onclick = () => toast(editor.undo() ? 'Действие отменено' : 'Нечего отменять');
$('redoBtn').onclick = () => toast(editor.redo() ? 'Действие повторено' : 'Нечего повторять');
$('clearBtn').onclick = () => card('Очистить весь код?', 'Это действие удалит содержимое текущего файла. Сначала подтвердите намерение.', {
  okText: 'Продолжить',
  onOk: () => card('Последнее подтверждение', 'Вы действительно хотите полностью очистить текущий файл? Отменить это действие можно кнопкой ↶.', {
    okText: 'Да, очистить',
    onOk: () => { editor.load(''); project.code = ''; project.save(); toast('Код очищен'); }
  })
});

// ---- плашки (приветствие и напоминание об отдыхе) ----
function card(title, text, { alt, onAlt, onOk, okText } = {}) {
  $('cardTitle').textContent = title; $('cardText').textContent = text;
  const a = $('cardAlt'); a.hidden = !alt; if (alt) a.textContent = alt;
  a.onclick = () => { $('card').hidden = true; if (onAlt) onAlt(); };
  $('cardOk').textContent = okText || 'Продолжить';
  $('cardOk').onclick = () => { $('card').hidden = true; if (onOk) onOk(); };
  $('card').hidden = false;
}
setTimeout(() => card(`Библиотека: ${LIBS[lib].name}`, LIBS[lib].real ? 'Код запускается прямо здесь. Библиотека ставится в фоне.' : 'Код запускается в эмуляторе Telegram прямо здесь — пишите и проверяйте бота в чате.'), 500);
const adKey = 'risportal_company_ad_seen';
if (!sessionStorage.getItem(adKey)) setTimeout(() => { $('companyAd').hidden = false; sessionStorage.setItem(adKey, '1'); }, 1800);
$('companyAdClose').onclick = () => { $('companyAd').hidden = true; };
$('companyAd').onclick = e => { if (e.target === $('companyAd')) $('companyAd').hidden = true; }; 
const t0 = Date.now(); let shown = 0;
setInterval(() => {
  const h = Math.floor((Date.now() - t0) / 3600000);
  if (h > shown && $('card').hidden) {
    shown = h;
    card('Отдохнуть или продолжить работу?', `Вы работаете уже ${h} ч. Небольшой перерыв пойдёт на пользу.`, { alt: 'Отдохнуть', onAlt: () => openLink('https://www.youtube.com/') });
  }
}, 20000);

// ---- файлы ----
const download = (name, text) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name;
  document.body.append(a); a.click(); a.remove();
};
function openFile(name) { project.active = name; project.save(); editor.load(project.code); $('fileName').textContent = name; renderFiles(); }
function renderFiles() {
  const box = $('fileList'); box.textContent = '';
  project.names().forEach(n => {
    const r = document.createElement('div'); r.className = 'frow' + (n === project.active ? ' on' : '');
    const s = document.createElement('span'); s.textContent = '📄 ' + n; r.append(s);
    if (n !== 'main.py') { const d = document.createElement('button'); d.className = 'del'; d.textContent = '✕'; d.setAttribute('aria-label', 'Удалить ' + n);
      d.onclick = e => { e.stopPropagation(); project.remove(n); openFile(project.active); }; r.append(d); }
    r.onclick = () => { openFile(n); wins.close('files'); };
    box.append(r);
  });
}
$('filesBtn').onclick = () => { renderFiles(); wins.open('files'); };
$('saveBtn').onclick = () => { project.save(); toast('Сохранено ✓'); };
$('newForm').onsubmit = e => {
  e.preventDefault();
  let n = $('newName').value.trim(); $('newName').value = '';
  if (!n) return;
  if (!/\.\w+$/.test(n)) n += '.py';
  if (!/^[\w\-. ]+$/.test(n)) return toast('Недопустимое имя файла');
  if (project.files[n] !== undefined) return toast('Такой файл уже есть');
  project.add(n, ''); openFile(n); wins.close('files');
};
$('fOpen').onclick = () => $('fPick').click();
$('fPick').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  let n = f.name.replace(/[^\w\-. ]/g, '_'); if (project.files[n] !== undefined && n !== 'main.py') n = 'imp_' + n;
  const txt = await f.text();
  if (n === 'main.py') project.files['main.py'] = txt; else project.add(n, txt);
  openFile(n); wins.close('files'); toast('Файл открыт'); e.target.value = '';
};
$('fDl').onclick = () => { download(project.active, editor.value); toast('Файл отправлен на скачивание'); };
$('fCopy').onclick = async () => { try { await navigator.clipboard.writeText(editor.value); toast('Код скопирован'); } catch (e) { toast('Не удалось скопировать'); } };
openFile(project.active);

// ---- Ris Host: управление локальными Python-процессами через Termux agent ----
const HOST_API = 'http://127.0.0.1:8765';
const hostStoreKey = 'risportal_host_servers_v2';
let hostServers = [];
let editingServerId = null, selectedPyFile = null, hostAgentOnline = false;
try { hostServers = JSON.parse(localStorage.getItem(hostStoreKey) || '[]'); if (!Array.isArray(hostServers)) hostServers = []; } catch { hostServers = []; }
const hostSave = () => localStorage.setItem(hostStoreKey, JSON.stringify(hostServers));
const hostEditor = $('hostEditor');
async function hostApi(path, data) {
  const res = await fetch(HOST_API + path, {
    method: data ? 'POST' : 'GET',
    headers: data ? {'Content-Type':'application/json'} : {},
    body: data ? JSON.stringify(data) : undefined
  });
  const out = await res.json();
  if (!res.ok || out.error) throw new Error(out.error || `HTTP ${res.status}`);
  return out;
}
async function checkHostAgent() {
  try {
    await hostApi('/api/health');
    hostAgentOnline = true;
    $('hostFootnote').textContent = 'Локальный агент подключён. Python-файлы запускаются на этом Android через Termux.';
  } catch {
    hostAgentOnline = false;
    $('hostFootnote').textContent = 'Для запуска серверов откройте Termux, запустите ris_host_agent.py и оставьте Termux работающим.';
  }
  renderHost();
}
function hostNetwork() {
  const el = $('hostNet');
  if (navigator.onLine) { el.classList.add('online'); el.innerHTML = '<i></i> Интернет включён'; }
  else { el.classList.remove('online'); el.innerHTML = '<i></i> Нет интернета'; }
}
window.addEventListener('online', hostNetwork); window.addEventListener('offline', hostNetwork); hostNetwork();
async function refreshHostServers() {
  if (!hostAgentOnline) return;
  try {
    const data = await hostApi('/api/servers');
    hostServers = data.servers || []; hostSave();
  } catch { hostAgentOnline = false; }
  renderHost();
}
function renderHost() {
  const box = $('hostServers'); box.textContent = '';
  $('hostCount').textContent = hostServers.length ? `${hostServers.length} сервер(а)` : 'Пока нет серверов';
  if (!hostServers.length) {
    const empty = document.createElement('div'); empty.className = 'host-empty';
    empty.innerHTML = '<strong>Здесь пока тихо</strong>Добавьте Python-файл, чтобы создать свой первый сервер.';
    box.append(empty);
  }
  hostServers.forEach(server => {
    const card = document.createElement('div'); card.className = 'server-card';
    const symbol = document.createElement('div'); symbol.className = 'server-symbol'; symbol.textContent = '⌘';
    const main = document.createElement('div'); main.className = 'server-main';
    const title = document.createElement('b'); title.textContent = server.name;
    const sub = document.createElement('small'); sub.textContent = server.file || 'Файл не выбран';
    const status = document.createElement('div'); status.className = 'server-status';
    status.textContent = server.running ? 'Включён' : 'Отключён';
    main.append(title, sub, status);
    const edit = document.createElement('button'); edit.className = 'server-edit'; edit.textContent = 'Изменить';
    edit.onclick = () => openHostEditor(server.id);
    card.append(symbol, main, edit); box.append(card);
  });
  const speed = $('hostSpeedList'); speed.textContent = '';
  if (!hostServers.length) { const empty = document.createElement('div'); empty.className = 'speed-empty'; empty.textContent = 'Добавьте сервер, чтобы увидеть его статус.'; speed.append(empty); }
  else hostServers.forEach(s => {
    const row = document.createElement('div'); row.className = 'speed-row';
    const a = document.createElement('span'); a.textContent = s.name;
    const b = document.createElement('span'); b.textContent = s.running ? `PID ${s.pid || 'активен'}` : 'Отключён';
    row.append(a,b); speed.append(row);
  });
}
function openHostEditor(id = null) {
  editingServerId = id; selectedPyFile = null;
  const server = id ? hostServers.find(x => x.id === id) : null;
  $('hostEditorTitle').textContent = server ? 'Настройки сервера' : 'Новый сервер';
  $('serverName').value = server?.name || '';
  $('serverFileName').textContent = server?.file || 'Файл не выбран';
  $('serverError').textContent = server?.file ? (server.running ? 'Сервер запущен.' : 'Файл сохранён. Можно запустить сервер.') : 'Выберите Python-файл .py.';
  $('hostDelete').hidden = !server;
  $('serverToggle').disabled = !server?.file || !hostAgentOnline;
  $('serverToggle').textContent = server?.running ? '■ Остановить сервер' : '▶ Запустить сервер';
  hostEditor.hidden = false; requestAnimationFrame(() => hostEditor.classList.add('open'));
}
function closeHostEditor() { hostEditor.classList.remove('open'); setTimeout(() => { hostEditor.hidden = true; }, 220); }
async function openRisHost() { await checkHostAgent(); await refreshHostServers(); wins.open('host'); }
$('hostNavHome').onclick = () => { document.querySelector('.host-content')?.scrollTo?.({top:0,behavior:'smooth'}); };
$('hostNavAdd').onclick = () => openHostEditor();
$('hostNavRefresh').onclick = async () => { await checkHostAgent(); await refreshHostServers(); toast('Ris Host обновлён'); };
if (new URLSearchParams(location.search).get('view') === 'host') openRisHost();
$('hostAdd').onclick = () => openHostEditor();
$('hostEditorBack').onclick = closeHostEditor;
$('serverPick').onclick = () => $('serverFile').click();
$('serverFile').onchange = e => {
  selectedPyFile = e.target.files?.[0] || null;
  if (selectedPyFile) {
    $('serverFileName').textContent = selectedPyFile.name;
    $('serverError').textContent = `${selectedPyFile.name} · ${Math.ceil(selectedPyFile.size/1024)} КБ. Нажмите «Сохранить сервер», чтобы передать файл на Android.`;
    $('serverToggle').disabled = !hostAgentOnline;
  }
};
$('serverSave').onclick = async () => {
  const name = $('serverName').value.trim();
  if (!name) return toast('Введите название сервера');
  if (!selectedPyFile && !editingServerId) return toast('Сначала выберите .py файл');
  if (!hostAgentOnline) return toast('Откройте локальный агент Ris Host в Termux');
  try {
    if (selectedPyFile) {
      const bytes = await selectedPyFile.arrayBuffer();
      let binary = ''; new Uint8Array(bytes).forEach(b => binary += String.fromCharCode(b));
      const id = editingServerId || `srv_${Date.now()}`;
      const saved = await hostApi('/api/upload', {id, name, filename:selectedPyFile.name, content:btoa(binary)});
      if (!hostServers.some(x => x.id === saved.id)) hostServers.push(saved);
    } else {
      const old = hostServers.find(x => x.id === editingServerId);
      if (old) old.name = name;
    }
    hostSave(); await refreshHostServers(); closeHostEditor(); toast('Файл сохранён на Android');
  } catch (err) { $('serverError').textContent = err.message; toast('Не удалось сохранить файл'); }
};
$('hostDelete').onclick = async () => {
  if (!editingServerId) return;
  try { await hostApi('/api/delete', {id:editingServerId}); hostServers = hostServers.filter(x => x.id !== editingServerId); hostSave(); closeHostEditor(); renderHost(); }
  catch (e) { toast(e.message); }
};
$('serverToggle').onclick = async () => {
  const server = hostServers.find(x => x.id === editingServerId);
  if (!server) return;
  try {
    const data = await hostApi(server.running ? '/api/stop' : '/api/start', {id:server.id});
    server.running = data.running; server.pid = data.pid || null;
    $('serverError').textContent = server.running ? `Сервер запущен. PID: ${server.pid || 'активен'}` : 'Сервер остановлен.';
    $('serverToggle').textContent = server.running ? '■ Остановить сервер' : '▶ Запустить сервер';
    await refreshHostServers();
  } catch (e) { $('serverError').textContent = e.message; toast('Ошибка Ris Host'); }
};
$('hostEditor').addEventListener('click', e => { if (e.target === hostEditor) closeHostEditor(); });
checkHostAgent();
// ---- консоль и чат ----
const rOut = $('runOut'), rState = $('runState'), chatLog = $('chatLog');
const setState = (t, c = '') => { rState.textContent = t; rState.className = 'chip ' + c; };
const rPrint = (t, c) => { const d = document.createElement('div'); if (c) d.className = c; d.textContent = t.replace(/\n$/, ''); rOut.append(d); rOut.scrollTop = rOut.scrollHeight; };
const tab = chat => { $('tabCon').classList.toggle('on', !chat); $('tabChat').classList.toggle('on', chat); rOut.hidden = chat; $('chat').hidden = !chat; };
$('tabCon').onclick = () => tab(false); $('tabChat').onclick = () => tab(true);
let simOn = false;

function bubble(who, text, id) {
  const d = document.createElement('div'); d.className = 'msg ' + who; if (id) d.dataset.id = id;
  const t = document.createElement('div'); t.className = 'mt'; t.textContent = text; d.append(t);
  chatLog.append(d); chatLog.scrollTop = chatLog.scrollHeight; return d;
}
function setInline(el, rows, id) {
  const old = el.querySelector('.ibtns'); if (old) old.remove();
  if (!rows || !rows.length) return;
  const box = document.createElement('div'); box.className = 'ibtns';
  rows.forEach(r => { const row = document.createElement('div'); row.className = 'irow';
    r.forEach(b => { const x = document.createElement('button'); x.className = 'ibtn'; x.textContent = b.t;
      x.onclick = () => { if (b.u) openLink(b.u); else if (b.d != null) { sim({ kind: 'callback', data: b.d, mid: +id, text: el.querySelector('.mt').textContent }); } };
      row.append(x); }); box.append(row); });
  el.append(box);
}
function setReply(rows) {
  const box = $('chatReply'); box.textContent = '';
  (rows || []).forEach(r => r.forEach(t => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => say(t); box.append(b); }));
}
function onChat(m) {
  if (m.toast) return toast(m.toast);
  if (m.who === 'sys') return bubble('sys', m.text);
  if (m.edit) { const el = chatLog.querySelector(`[data-id="${m.id}"]`);
    if (el) { el.querySelector('.mt').textContent = m.text; setInline(el, m.inline, m.id); } return; }
  const el = bubble('bot', m.text, m.id); setInline(el, m.inline, m.id);
  if (m.reply !== undefined) setReply(m.reply);
}
const sim = async ev => { const r = await runner.sim(ev); if (r.status === 'busy') toast('Бот занят, повторите через секунду'); };
const say = t => { bubble('me', t); sim({ kind: 'text', text: t }); };
$('chatForm').onsubmit = e => { e.preventDefault(); const t = $('chatIn').value.trim(); $('chatIn').value = ''; if (t) say(t); };
$('chatStart').onclick = () => say('/start');

// ---- Python ----
let libReady = Promise.resolve({ status: 'ok' });
const installLib = () => { if (LIBS[lib].real) libReady = runner.pip([LIBS[lib].pkg], t => rPrint(t, 'sys')); };
const runner = createRunner(CONFIG, {
  onOut: (t, isErr) => rPrint(t, isErr ? 'err' : ''),
  onChat, onSimReady: () => { simOn = true; tab(true); rPrint('Бот запущен в эмуляторе. Пишите ему во вкладке «Чат».', 'okk'); },
  onState: s => { if (s === 'ready') installLib(); }
});
wins.onClose = id => { if (id === 'run') runner.stop('run'); };

function findCause(tb) {
  const nm = tb.match(/NameError: name '([^']+)'/), sg = tb.match(/Did you mean: '([^']+)'/);
  if (!nm || !sg) return;
  const re = new RegExp(`^\\s*(?:async\\s+def|def|class)\\s+${sg[1]}\\b|^\\s*${sg[1]}\\s*=`);
  const i = editor.value.split('\n').findIndex(l => re.test(l));
  if (i < 0) return;
  editor.markHint(i + 1);
  rPrint(`\nВозможная причина (строка ${i + 1}): здесь определено «${sg[1]}», а в коде используется «${nm[1]}». Похоже на опечатку.`, 'warn');
}
function report(r, name) {
  switch (r.status) {
    case 'ok': simOn ? setState('Бот запущен', 'good') : setState('Готово', 'good'); rPrint('\n[Выполнено без ошибок]', 'okk'); break;
    case 'syntax':
      setState('Ошибка', 'bad');
      rPrint(`ERROR: ${r.type}\nFile: ${name}\nLine: ${r.line || 'неизвестна'}\nПричина: ${r.msg}.` + (r.text ? `\n    ${r.text.trim()}` : '') + '\n\nКод не был запущен.', 'err');
      editor.markError(r.line); break;
    case 'runtime':
      setState('Ошибка', 'bad'); rPrint('\n' + r.traceback.trimEnd(), 'err');
      if (r.line) { rPrint(`\nПрограмма остановилась на строке ${r.line}.`, 'err'); editor.markError(r.line); }
      findCause(r.traceback); break;
    case 'timeout': setState('Остановлено', 'bad'); rPrint(`Превышено время выполнения (${CONFIG.timeoutMs / 1000} с). Выполнение остановлено.`, 'err'); break;
    case 'busy': rPrint('Python занят. Подождите несколько секунд и нажмите Run ещё раз.', 'warn'); break;
    case 'unavailable': setState('Недоступно', 'bad'); rPrint(`Python не загружен: ${r.message || 'неизвестная ошибка'}\nПроверьте интернет и нажмите Run ещё раз.`, 'err'); break;
  }
}
$('runBtn').onclick = async () => {
  wins.open('run');
  if (runner.running && runner.kind === 'run') return;
  project.save(); const name = project.active;
  rOut.textContent = ''; chatLog.textContent = ''; setReply([]); simOn = false; tab(false);
  editor.clearError(); setState('Выполняется', 'busy');
  if (runner.state === 'loading') { rPrint('Загрузка Python (Pyodide)…', 'sys'); await runner.ready; }
  else if (runner.running) rPrint(`Устанавливается ${LIBS[lib].name}…`, 'sys');
  const lr = await libReady;
  if (lr.status === 'error' || lr.status === 'unavailable') rPrint(`Библиотека ${LIBS[lib].name} не установилась: ${lr.message || ''}\nКод запускается без неё — импорт может не пройти.\n`, 'warn');
  const r = await runner.run(editor.value, project.files, name);
  if (r.status !== 'cancelled') report(r, name);
};
