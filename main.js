import { CONFIG } from './config.js';
import { Project } from './project.js';
import { Editor } from './editor.js';
import { Windows } from './windows.js';
import { createRunner } from './runner.js';

const $ = id => document.getElementById(id);
const editor = new Editor(new Project());
const wins = new Windows();
const line = (box, text, cls) => {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = text; box.append(d); box.scrollTop = box.scrollHeight;
};
// тап по пустому месту редактора вызывает клавиатуру
$('scroller').addEventListener('click', e => { if (e.target.closest('#scroller')) $('ta').focus(); });

// ---- меню ----
const drawer = $('drawer'), scrim = $('scrim');
const menu = on => { drawer.classList.toggle('on', on); scrim.classList.toggle('on', on); };
$('menuBtn').onclick = () => menu(true);
scrim.onclick = () => menu(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
drawer.querySelectorAll('[data-win]').forEach(b => b.onclick = () => { menu(false); wins.open(b.dataset.win); });
$('fsUp').onclick = () => editor.setFont(editor.fs + 1);
$('fsDown').onclick = () => editor.setFont(editor.fs - 1);

// ---- панель быстрых символов (как в Pydroid) ----
const KEYS = [['⇥', '    ', 0], ['(', '()', 1], [')', ')', 0], ['[', '[]', 1], [']', ']', 0], ['{', '{}', 1], ['}', '}', 0],
  ['"', '""', 1], ["'", "''", 1], [':', ':', 0], ['=', '=', 0], ['.', '.', 0], [',', ',', 0], ['#', '#', 0], ['_', '_', 0], ['↶', 'undo'], ['↷', 'redo']];
KEYS.forEach(([label, t, back]) => {
  const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-label', label);
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (t === 'undo' || t === 'redo') editor.undo(t === 'redo'); else editor.insertPair(t, back);
  });
  $('keys').append(b);
});

// ---- Python runtime ----
const rOut = $('runOut'), rState = $('runState'), tOut = $('termOut'), pOut = $('pipOut');
const setState = (t, c = '') => { rState.textContent = t; rState.className = 'chip ' + c; };
const rPrint = (t, c) => line(rOut, t.replace(/\n$/, ''), c);
const tPrint = (t, c) => line(tOut, t.replace(/\n$/, ''), c);
const pPrint = (t, c) => line(pOut, t.replace(/\n$/, ''), c);

const runner = createRunner(CONFIG, {
  onOut: (t, isErr, kind) => (kind === 'repl' ? tPrint : rPrint)(t, isErr ? 'err' : ''),
  onState: s => {
    const el = $('stPy');
    el.textContent = { loading: 'Python загружается…', ready: 'Python готов', error: 'Python не загружен' }[s];
    el.className = s === 'ready' ? 'ok' : s === 'error' ? 'bad' : '';
  }
});
wins.onClose = id => { if (id === 'run' || id === 'pip') runner.stop(id); };

// Опечатки: «name 'command' is not defined. Did you mean: 'commad'?» -> показываем, где определено 'commad'
function findCause(tb) {
  const nm = tb.match(/NameError: name '([^']+)'/), sg = tb.match(/Did you mean: '([^']+)'/);
  if (!nm || !sg) return;
  const code = editor.value.split('\n');
  const re = new RegExp(`^\\s*(?:async\\s+def|def|class)\\s+${sg[1]}\\b|^\\s*${sg[1]}\\s*=`);
  const i = code.findIndex(l => re.test(l));
  if (i < 0) return;
  editor.markHint(i + 1);
  rPrint(`\nВозможная причина (строка ${i + 1}): здесь определено «${sg[1]}», а в коде используется «${nm[1]}». Похоже на опечатку.`, 'warn');
}

function report(r) {
  switch (r.status) {
    case 'ok': setState('Готово', 'good'); rPrint('\n[Выполнено без ошибок]', 'okk'); break;
    case 'syntax':
      setState('Ошибка', 'bad');
      rPrint(`ERROR: ${r.type}\nFile: main.py\nLine: ${r.line || 'неизвестна'}\nПричина: ${r.msg}.` +
        (r.text ? `\n    ${r.text.trim()}` : '') + '\n\nКод не был запущен.', 'err');
      editor.markError(r.line); break;
    case 'runtime':
      setState('Ошибка', 'bad');
      rPrint('\n' + r.traceback.trimEnd(), 'err');
      if (r.line) { rPrint(`\nПрограмма остановилась на строке ${r.line}.`, 'err'); editor.markError(r.line); }
      findCause(r.traceback); break;
    case 'timeout':
      setState('Остановлено', 'bad');
      rPrint(`Превышено время выполнения (${CONFIG.timeoutMs / 1000} с). Выполнение остановлено.`, 'err'); break;
    case 'busy': rPrint('Python занят. Дождитесь завершения предыдущей команды.', 'warn'); break;
    case 'unavailable':
      setState('Недоступно', 'bad');
      rPrint(`Python не загружен: ${r.message || 'неизвестная ошибка'}\nПроверьте интернет и нажмите Run ещё раз.`, 'err'); break;
  }
}
$('runBtn').onclick = async () => {
  wins.open('run');
  if (runner.running) return;
  rOut.textContent = ''; editor.clearError(); setState('Выполняется', 'busy');
  if (runner.state === 'loading') rPrint('Загрузка Python (Pyodide)…', 'sys');
  const r = await runner.run(editor.value);
  if (r.status !== 'cancelled') report(r);
};

// ---- pip (micropip) ----
async function pipCmd(text, print) {
  const parts = text.trim().replace(/^pip3?\s*/, '').split(/\s+/).filter(Boolean);
  const sub = parts[0], pkgs = parts.slice(1).filter(p => !p.startsWith('-'));
  if (sub === 'list') {
    const r = await runner.repl('import micropip; print(micropip.list())');
    if (r.status === 'error') print(r.text, 'err');
    return;
  }
  if (sub !== 'install' || !pkgs.length) { print('Использование: install имя_пакета [ещё_пакет] | list', 'err'); return; }
  if (runner.state === 'loading') print('Загрузка Python (Pyodide)…', 'sys');
  const r = await runner.pip(pkgs, t => print(t, 'sys'));
  if (r.status === 'ok') print('Готово. Пакеты доступны в Run и в Terminal.', 'okk');
  else if (r.status === 'busy') print('Python занят. Дождитесь завершения программы.', 'warn');
  else if (r.status === 'timeout') print('Превышено время установки (3 мин). Python перезапущен.', 'err');
  else if (r.status !== 'cancelled') print('Ошибка: ' + (r.message || 'не удалось установить'), 'err');
}
pPrint('PIP работает через micropip прямо в браузере.', 'sys');
pPrint('Подходят пакеты на чистом Python и пакеты из каталога Pyodide (numpy, pandas…). Команды: install имя, list', 'sys');
$('pipClear').onclick = () => { pOut.textContent = ''; };
$('pipForm').onsubmit = async e => {
  e.preventDefault();
  const cmd = $('pipIn').value.trim(); $('pipIn').value = '';
  if (!cmd) return;
  pPrint('$ pip ' + cmd.replace(/^pip3?\s*/, ''), 'cmd');
  $('pipIn').disabled = true; await pipCmd(cmd, pPrint); $('pipIn').disabled = false;
};

// ---- Terminal: Python-консоль + pip, ls, cat, run ----
tPrint('RisPortal Terminal — Python-консоль (в браузере). Команды: help', 'sys');
$('termClear').onclick = () => { tOut.textContent = ''; };
$('termForm').onsubmit = async e => {
  e.preventDefault();
  const cmd = $('termIn').value.trim(); $('termIn').value = '';
  if (!cmd) return;
  tPrint('>>> ' + cmd, 'cmd');
  const [w, ...rest] = cmd.split(/\s+/);
  if (cmd === 'help') tPrint('Python: любое выражение или команда, например  print(2+2)  или  import math\nКоманды: pip install имя | pip list | ls | cat main.py | run | clear\nНастоящая оболочка ОС в браузере недоступна — для неё нужен backend.', 'sys');
  else if (w === 'clear' || w === 'cls') tOut.textContent = '';
  else if (w === 'ls' || w === 'dir') tPrint('main.py', 'sys');
  else if (w === 'cat' && rest[0] === 'main.py') tPrint(editor.value);
  else if (w === 'run' || cmd === 'python main.py') { wins.close('terminal'); $('runBtn').click(); }
  else if (w === 'pip' || w === 'pip3') { $('termIn').disabled = true; await pipCmd(cmd, tPrint); $('termIn').disabled = false; }
  else {
    $('termIn').disabled = true;
    const r = await runner.repl(cmd);
    $('termIn').disabled = false;
    if (r.status === 'error') tPrint(r.text, 'err');
    else if (r.status === 'busy') tPrint('Python занят. Дождитесь завершения программы.', 'warn');
    else if (r.status === 'timeout') tPrint('Команда выполнялась больше 15 с и была остановлена (состояние консоли сброшено).', 'err');
    else if (r.status === 'unavailable') tPrint('Python не загружен: ' + (r.message || 'нет сети?'), 'err');
  }
  $('termIn').focus();
};
