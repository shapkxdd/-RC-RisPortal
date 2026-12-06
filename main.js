import { CONFIG } from './config.js';
import { Project, LIBS } from './project.js';
import { Editor } from './editor.js';
import { Windows } from './windows.js';
import { createRunner } from './runner.js';

const $ = id => document.getElementById(id);
const tg = window.Telegram && window.Telegram.WebApp;
try {
  if (tg) { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    if (tg.setHeaderColor) tg.setHeaderColor('#2b2d30'); if (tg.setBackgroundColor) tg.setBackgroundColor('#1e1f22'); }
} catch (e) {}

const q = new URLSearchParams(location.search).get('lib');
const lib = LIBS[q] ? q : 'aiogram';
const editor = new Editor(new Project(lib));
const wins = new Windows();
$('scroller').addEventListener('click', () => $('ta').focus());

// панель символов
const KEYS = [['⇥', '    ', 0], ['(', '()', 1], [')', ')', 0], ['[', '[]', 1], [']', ']', 0], ['{', '{}', 1], ['}', '}', 0],
  ['"', '""', 1], ["'", "''", 1], [':', ':', 0], ['=', '=', 0], ['.', '.', 0], [',', ',', 0], ['#', '#', 0], ['_', '_', 0], ['↶', 'undo'], ['↷', 'redo']];
KEYS.forEach(([label, t, back]) => {
  const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-label', label);
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (t === 'undo' || t === 'redo') editor.undo(t === 'redo'); else editor.insertPair(t, back); });
  $('keys').append(b);
});

// консоль Run
const rOut = $('runOut'), rState = $('runState');
const setState = (t, c = '') => { rState.textContent = t; rState.className = 'chip ' + c; };
const rPrint = (t, c) => {
  const d = document.createElement('div'); if (c) d.className = c;
  d.textContent = t.replace(/\n$/, ''); rOut.append(d); rOut.scrollTop = rOut.scrollHeight;
};

// библиотека выбранного в боте типа ставится в фоне; после перезапуска Python — снова
let libReady = Promise.resolve({ status: 'ok' });
const installLib = () => { libReady = runner.pip([LIBS[lib].pkg], t => rPrint(t, 'sys')); };
const runner = createRunner(CONFIG, {
  onOut: (t, isErr) => rPrint(t, isErr ? 'err' : ''),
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
      findCause(r.traceback);
      if (/can't start new thread/.test(r.traceback))
        rPrint('\nПодсказка: в браузере нет потоков. Для pyTelegramBotAPI используйте telebot.TeleBot("токен", threaded=False)', 'warn');
      break;
    case 'timeout': setState('Остановлено', 'bad'); rPrint(`Превышено время выполнения (${CONFIG.timeoutMs / 1000} с). Выполнение остановлено.`, 'err'); break;
    case 'busy': rPrint('Python занят. Подождите несколько секунд и нажмите Run ещё раз.', 'warn'); break;
    case 'unavailable': setState('Недоступно', 'bad'); rPrint(`Python не загружен: ${r.message || 'неизвестная ошибка'}\nПроверьте интернет и нажмите Run ещё раз.`, 'err'); break;
  }
}

$('runBtn').onclick = async () => {
  wins.open('run');
  if (runner.running && runner.kind === 'run') return;
  rOut.textContent = ''; editor.clearError(); setState('Выполняется', 'busy');
  if (runner.state === 'loading') rPrint('Загрузка Python (Pyodide)…', 'sys');
  else if (runner.running) rPrint(`Устанавливается ${LIBS[lib].name}…`, 'sys');
  if (runner.state === 'loading') await runner.ready;
  const lr = await libReady;
  if (lr.status === 'error' || lr.status === 'unavailable')
    rPrint(`Библиотека ${LIBS[lib].name} не установилась: ${lr.message || ''}\nКод проверяется без неё — импорт может не пройти.\n`, 'warn');
  else if (lr.status === 'timeout') rPrint(`Установка ${LIBS[lib].name} заняла слишком долго. Нажмите Run ещё раз.`, 'warn');
  if (/\.(infinity_)?polling\(|start_polling\(|run_polling\(/.test(editor.value))
    rPrint('Внимание: polling (приём сообщений из Telegram) в браузере не работает — нет сетевых соединений. Проверяется только логика кода.', 'warn');
  const r = await runner.run(editor.value);
  if (r.status !== 'cancelled') report(r);
};
