import { highlight } from './highlight.js';

const KW = 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ');
const BI = 'abs all any bin bool bytes callable chr dict dir divmod enumerate eval exec filter float format getattr globals hasattr hash hex id input int isinstance iter len list locals map max min next object oct open ord pow print range repr reversed round set setattr slice sorted str sum super tuple type vars zip self Exception ValueError TypeError KeyError IndexError AttributeError RuntimeError NameError ImportError __name__ __init__ __main__'.split(' ');
const W = s => s.split(' ');
const GEN = W('append extend insert remove pop clear sort reverse index count items keys values get update setdefault join split strip lstrip rstrip lower upper title capitalize replace startswith endswith find format encode decode isdigit isalpha copy');
const COMMON = {
  os: W('environ getenv path listdir getcwd makedirs remove'), asyncio: W('run sleep gather create_task get_event_loop Queue wait_for'),
  json: W('dumps loads dump load'), time: W('time sleep strftime perf_counter'), random: W('randint choice random shuffle sample randrange'),
  re: W('match search findall sub compile split'), datetime: W('datetime date timedelta now today'),
  logging: W('basicConfig info debug warning error getLogger INFO DEBUG'),
  chat: W('id type title username first_name'), from_user: W('id username first_name last_name is_bot language_code')
};
// подсказки зависят от выбранной библиотеки
const LIBS = {
  aiogram: {
    names: W('aiogram Bot Dispatcher Router F types filters Command CommandStart Message CallbackQuery InlineKeyboardMarkup InlineKeyboardButton ReplyKeyboardMarkup KeyboardButton ReplyKeyboardRemove InlineKeyboardBuilder ReplyKeyboardBuilder ParseMode start_polling'),
    mem: { message: W('answer reply text from_user chat message_id date answer_photo answer_document answer_video answer_voice answer_location edit_text delete photo caption content_type bot'), call: W('data message from_user answer id bot chat_instance'),
      bot: W('send_message send_photo send_document send_video send_audio send_voice send_location send_polling edit_message_text delete_message answer_callback_query get_me set_my_commands delete_webhook session token get_chat get_chat_member'),
      dp: W('message callback_query edited_message channel_post inline_query start_polling include_router shutdown startup'), F: W('text data photo from_user'), types: W('Message CallbackQuery InlineKeyboardButton InlineKeyboardMarkup ReplyKeyboardMarkup KeyboardButton ReplyKeyboardRemove'),
      filters: W('Command CommandStart CommandObject'), aiogram: W('Bot Dispatcher Router F types filters') },
    snips: { aiobot: `import asyncio
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message

bot = Bot(token="123456:TEST")
dp = Dispatcher()


@dp.message(CommandStart())
async def start(message: Message):
    await message.answer("Привет!")


async def main():
    await dp.start_polling(bot)


asyncio.run(main())`,
      ahandler: `@dp.message()
async def handler(message: Message):
    await message.answer(message.text)`,
      acallback: `@dp.callback_query(F.data == "btn")
async def on_btn(call: CallbackQuery):
    await call.answer("Нажато")`,
      start_handler: `@dp.message(CommandStart())
async def start(message: Message):
    await message.answer("Привет!")`,
      message_handler: `@dp.message()
async def message_handler(message: Message):
    await message.answer(message.text)`,
      inline_keyboard: `from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

keyboard = InlineKeyboardMarkup(inline_keyboard=[
    [InlineKeyboardButton(text="Открыть", callback_data="open")]
])`,
      callback_handler: `@dp.callback_query(F.data == "open")
async def callback_handler(call: CallbackQuery):
    await call.answer()
    await call.message.answer("Кнопка нажата")`,
      echo_handler: `@dp.message()
async def echo(message: Message):
    await message.answer(message.text)`,
      bot_start: `async def main():
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())` }
  },
  telebot: {
    names: W('telebot TeleBot types message_handler callback_query_handler reply_to infinity_polling polling InlineKeyboardMarkup InlineKeyboardButton ReplyKeyboardMarkup KeyboardButton ReplyKeyboardRemove'),
    mem: { message: W('text chat from_user message_id date content_type reply_to_message json entities caption photo document audio video voice sticker location contact reply_to_message'), call: W('data message from_user id'),
      bot: W('message_handler callback_query_handler reply_to send_message send_photo send_document edit_message_text answer_callback_query delete_message send_chat_action register_next_step_handler infinity_polling polling get_me set_my_commands'),
      types: W('InlineKeyboardMarkup InlineKeyboardButton ReplyKeyboardMarkup KeyboardButton ReplyKeyboardRemove Message CallbackQuery'), telebot: W('TeleBot types') },
    snips: { tbot: `import telebot

bot = telebot.TeleBot("123456:TEST")


@bot.message_handler(commands=["start"])
def start(message):
    bot.reply_to(message, "Привет!")


bot.infinity_polling()`,
      thandler: `@bot.message_handler(commands=["help"])
def help_cmd(message):
    bot.reply_to(message, "Помощь")`,
      tcallback: `@bot.callback_query_handler(func=lambda c: c.data == "btn")
def on_btn(call):
    bot.answer_callback_query(call.id, "Нажато")`,
      start_handler: `@bot.message_handler(commands=["start"])
def start(message):
    bot.reply_to(message, "Привет!")`,
      message_handler: `@bot.message_handler(func=lambda message: True)
def message_handler(message):
    bot.send_message(message.chat.id, message.text)` }
  },
  ptb: { names: W('telegram Update Application CommandHandler MessageHandler filters ContextTypes run_polling'), mem: { update: W('message effective_user effective_chat callback_query'), context: W('bot args user_data chat_data') }, snips: {} },
  telethon: { names: W('telethon TelegramClient events NewMessage'), mem: { event: W('respond reply message text sender_id chat_id'), client: W('start run_until_disconnected send_message on') }, snips: {} }
};
const COMMON_SNIPS = { ifmain: `if __name__ == "__main__":
    main()`, tryx: `try:
    pass
except Exception as e:
    print(e)` };
const ALIAS = { msg: 'message', m: 'message', callback: 'call', query: 'call', cb: 'call' };
const KIND = { file: 'в проекте', keyword: 'ключевое', builtin: 'Python', method: 'метод', member: 'метод', bot: 'библиотека', snippet: 'шаблон' };
const HELP = { message_handler: 'Обработчик входящих сообщений', callback_query_handler: 'Обработчик нажатий inline-кнопок', send_message: 'Отправить сообщение в чат', reply_to: 'Ответить на сообщение', answer: 'Ответить пользователю', message: 'Обработчик сообщений', callback_query: 'Обработчик callback-запросов', infinity_polling: 'Запустить получение обновлений', polling: 'Запустить polling', send_photo: 'Отправить фото', send_document: 'Отправить файл', edit_message_text: 'Изменить текст сообщения', register_next_step_handler: 'Следующий шаг диалога', start_polling: 'Запустить бота', include_router: 'Подключить Router', CommandStart: 'Фильтр команды /start', InlineKeyboardMarkup: 'Разметка inline-клавиатуры', InlineKeyboardButton: 'Кнопка inline-клавиатуры' };
const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

export function candidates(code, prefix, afterDot, owner, lib = 'aiogram') {
  const L = LIBS[lib] || LIBS.aiogram, found = new Map();
  const add = (w, kind) => { if (!found.has(w)) found.set(w, kind); };
  if (afterDot) {
    (L.mem[owner] || COMMON[owner] || []).forEach(w => add(w, 'member'));
    for (const m of code.matchAll(/\.([A-Za-z_]\w*)/g)) add(m[1], 'file');
    GEN.forEach(w => add(w, 'method'));
  } else {
    for (const m of code.matchAll(/[A-Za-z_]\w*/g)) add(m[0], 'file');
    KW.forEach(w => add(w, 'keyword')); BI.forEach(w => add(w, 'builtin')); L.names.forEach(w => add(w, 'bot'));
    if (prefix.length > 1) Object.keys({ ...L.snips, ...COMMON_SNIPS }).forEach(w => add(w, 'snippet'));
  }
  const p = prefix.toLowerCase(), out = [];
  for (const [w, kind] of found) {
    if (w === prefix || !w.toLowerCase().startsWith(p)) continue;
    const rank = { member: 0, file: 0, builtin: 1, method: 1, bot: 1, keyword: 2, snippet: 3 }[kind];
    out.push({ w, kind, k: (w.startsWith(prefix) ? 0 : 10) + rank });
  }
  return out.sort((a, b) => a.k - b.k || a.w.length - b.w.length || a.w.localeCompare(b.w)).slice(0, 7);
}

export class Editor {
  constructor(project, lib) {
    const $ = id => document.getElementById(id);
    this.ta = $('ta'); this.hl = $('hl'); this.gut = $('gutter'); this.sc = $('scroller'); this.band = $('errBand');
    this.lib = lib; this.project = project; this.history = []; this.historyIndex = -1; this._historyLock = false; this.errLine = 0; this.hintLine = 0; this._n = 0; this.ac = null;
    this.cl = document.createElement('div'); this.cl.className = 'curline'; this.band.before(this.cl);
    this.hband = document.createElement('div'); this.hband.className = 'errband hint'; this.hband.hidden = true; this.band.after(this.hband);
    let fs = 14;
    try { fs = +localStorage.getItem('risportal.fs') || 14; } catch (e) {}
    this.setFont(fs);
    this.pop = document.createElement('div'); this.pop.className = 'ac'; this.pop.hidden = true; this.ta.parentElement.append(this.pop);
    this.load(project.code);
    this.pop.addEventListener('pointerdown', ev => { ev.preventDefault(); const it = ev.target.closest('.ac-i'); if (it) this.accept(+it.dataset.i); });
    this.ta.addEventListener('click', () => { this.hideAc(); this.updatePos(); });
    this.ta.addEventListener('blur', () => this.hideAc());
    this.ta.addEventListener('input', () => {
      project.code = this.ta.value; this.clearError(); this.render();
      if (!this._historyLock) this._recordHistory();
      if (this._skip) this._skip = false; else this.suggest();
    });
    document.addEventListener('selectionchange', () => { if (document.activeElement === this.ta) this.updatePos(); });
    this.ta.addEventListener('beforeinput', e => this.onBefore(e));
    this.ta.addEventListener('keydown', e => {
      if (this.ac) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); const n = this.ac.items.length;
          this.ac.sel = (this.ac.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; this.showAc(); return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); this.accept(this.ac.sel); return; }
        if (e.key === 'Escape') { this.hideAc(); return; }
      }
      if (e.key === 'Tab') { e.preventDefault(); e.shiftKey ? this.dedent() : this.insert('    '); }
    });
    this._pinch();
  }
  get value() { return this.ta.value; }
  get lh() { return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--lh')); }
  load(code) {
    this.ta.value = code; this.history = [code]; this.historyIndex = 0;
    this.clearError(); this.hideAc(); this.render(); this.updatePos();
  }
  _recordHistory() {
    const value = this.ta.value;
    if (this.history[this.historyIndex] === value) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(value);
    if (this.history.length > 300) this.history.shift();
    this.historyIndex = this.history.length - 1;
  }
  undo() {
    if (this.historyIndex <= 0) return false;
    this.historyIndex--;
    this._restoreHistory();
    return true;
  }
  redo() {
    if (this.historyIndex >= this.history.length - 1) return false;
    this.historyIndex++;
    this._restoreHistory();
    return true;
  }
  _restoreHistory() {
    this._historyLock = true;
    const value = this.history[this.historyIndex];
    this.ta.value = value; this.project.code = value;
    this.clearError(); this.hideAc(); this.render(); this.updatePos();
    this._historyLock = false;
    this.ta.focus();
  }
  onBefore(e) {
    const ta = this.ta, v = ta.value, p = ta.selectionStart, q = ta.selectionEnd;
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); this.newline(); return; }
    if (e.inputType === 'deleteContentBackward' && p === q && PAIRS[v[p - 1]] === v[p]) {
      e.preventDefault(); ta.setSelectionRange(p - 1, p + 1); document.execCommand('delete'); return;
    }
    if (e.inputType !== 'insertText' || !e.data || e.data.length !== 1) return;
    const c = e.data, next = v[q], prev = v[p - 1] || '';
    if (PAIRS[c]) {
      if (p !== q) { e.preventDefault(); this.insert(c + v.slice(p, q) + PAIRS[c]); return; }
      if ((c === '"' || c === "'") && next === c) { e.preventDefault(); ta.setSelectionRange(p + 1, p + 1); return; }
      if ((c === '"' || c === "'") && /\w/.test(prev)) return;
      if (next && /\w/.test(next)) return;
      e.preventDefault(); this.insert(c + PAIRS[c]); const n = ta.selectionStart - 1; ta.setSelectionRange(n, n); return;
    }
    if (')]}'.includes(c) && next === c) { e.preventDefault(); ta.setSelectionRange(p + 1, p + 1); }
  }
  insert(t) {
    this.ta.focus();
    if (!document.execCommand('insertText', false, t)) {
      this.ta.setRangeText(t, this.ta.selectionStart, this.ta.selectionEnd, 'end');
      this.ta.dispatchEvent(new Event('input'));
    }
  }
  newline() {
    const v = this.ta.value, p = this.ta.selectionStart;
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0, line = v.slice(ls, p);
    let ind = line.match(/^[ \t]*/)[0];
    if (/:\s*(#.*)?$/.test(line)) ind += '    ';
    const o = v[p - 1], c = v[p];
    if (PAIRS[o] && PAIRS[o] === c && o !== '"' && o !== "'") {  // Enter между скобками
      this.insert('\n' + ind + '    \n' + ind); const n = this.ta.selectionStart - ind.length - 1; this.ta.setSelectionRange(n, n); return;
    }
    this.insert('\n' + ind);
  }
  dedent() {
    const v = this.ta.value, p = this.ta.selectionStart;
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0, m = v.slice(ls).match(/^ {1,4}/);
    if (!m) return;
    this.ta.setSelectionRange(ls, ls + m[0].length); document.execCommand('delete');
    const np = Math.max(ls, p - m[0].length); this.ta.setSelectionRange(np, np);
  }
  updatePos() {
    const p = this.ta.selectionStart, before = this.ta.value.slice(0, p);
    const ln = before.split('\n').length;
    const col = before.length - before.lastIndexOf('\n');
    this.cl.style.setProperty('--ln', ln);
    const pos = document.getElementById('statusPos');
    if (pos) pos.textContent = `Строка ${ln}, столбец ${col}`;
  }
  render() {
    const code = this.ta.value;
    this.hl.innerHTML = highlight(code) + '\n';
    this._gutter(code.split('\n').length);
  }
  _gutter(n) {
    if (n === this._n && this._e === this.errLine && this._h === this.hintLine) return;
    this._n = n; this._e = this.errLine; this._h = this.hintLine;
    let h = '';
    for (let i = 1; i <= n; i++) h += `<i${i === this.errLine ? ' class="err"' : i === this.hintLine ? ' class="hint"' : ''}>${i}</i>`;
    this.gut.innerHTML = h;
  }
  setFont(px) {
    this.fs = Math.min(26, Math.max(10, Math.round(px)));
    const r = document.documentElement.style;
    r.setProperty('--fs', this.fs + 'px'); r.setProperty('--lh', Math.round(this.fs * 1.55) + 'px');
    try { localStorage.setItem('risportal.fs', this.fs); } catch (e) {}
  }
  markError(line) {
    if (!line) return;
    this.errLine = line; this.band.hidden = false; this.band.style.setProperty('--ln', line);
    this._gutter(this._n); this.sc.scrollTo({ top: Math.max(0, (line - 1) * this.lh - 60), behavior: 'smooth' });
  }
  markHint(line) {
    if (!line) return;
    this.hintLine = line; this.hband.hidden = false; this.hband.style.setProperty('--ln', line); this._gutter(this._n);
  }
  clearError() {
    if (!this.errLine && !this.hintLine) return;
    this.errLine = 0; this.hintLine = 0; this.band.hidden = true; this.hband.hidden = true; this._gutter(this._n);
  }
  suggest() {
    const v = this.ta.value, p = this.ta.selectionStart;
    if (p !== this.ta.selectionEnd) return this.hideAc();
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0, before = v.slice(ls, p), m = before.match(/[A-Za-z_]\w*$/);
    if (!m || before.includes('#')) return this.hideAc();
    const head = before.slice(0, before.length - m[0].length), afterDot = head.endsWith('.');
    const mo = head.match(/([A-Za-z_]\w*)\.$/), owner = mo ? (ALIAS[mo[1]] || mo[1]) : '';
    const items = candidates(v.slice(0, p - m[0].length) + v.slice(p), m[0], afterDot, owner, this.lib);
    if (!items.length) return this.hideAc();
    this.ac = { items, sel: 0, prefix: m[0], line: v.slice(0, p).split('\n').length - 1, col: head.length };
    this.showAc();
  }
  showAc() {
    const a = this.ac, pop = this.pop;
    pop.innerHTML = a.items.map((it, i) =>
      `<div class="ac-i${i === a.sel ? ' sel' : ''}" data-i="${i}"><span><b>${it.w.slice(0, a.prefix.length)}</b>${it.w.slice(a.prefix.length)}</span><small>${HELP[it.w] || KIND[it.kind]}</small></div>`).join('');
    pop.hidden = false;
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:var(--fs) var(--mono)';
    probe.textContent = 'M'.repeat(20); this.ta.parentElement.append(probe);
    const cw = probe.getBoundingClientRect().width / 20; probe.remove();
    const lh = this.lh, sc = this.sc, gw = this.gut.offsetWidth, pw = pop.offsetWidth, ph = pop.offsetHeight;
    const lo = sc.scrollLeft + 4, hi = sc.scrollLeft + sc.clientWidth - gw - pw - 4;
    pop.style.left = Math.max(lo, Math.min(12 + a.col * cw, hi)) + 'px';
    let top = 10 + (a.line + 1) * lh + 2;
    if (top + ph > sc.scrollTop + sc.clientHeight) top = 10 + a.line * lh - ph - 2;
    pop.style.top = Math.max(0, top) + 'px';
  }
  hideAc() { this.ac = null; if (this.pop) this.pop.hidden = true; }
  accept(i) {
    const a = this.ac; if (!a) return;
    const it = a.items[i], p = this.ta.selectionStart;
    this.hideAc(); this._skip = true;
    this.ta.setSelectionRange(p - a.prefix.length, p);
    if (it.kind === 'snippet') {
      const v = this.ta.value, ls = v.lastIndexOf('\n', p - 1) + 1, ind = v.slice(ls).match(/^[ \t]*/)[0];
      const text = ({ ...(LIBS[this.lib] || LIBS.aiogram).snips, ...COMMON_SNIPS })[it.w];
      this.insert(text.replace(/\n/g, '\n' + ind));
    } else this.insert(it.w);
  }
  _pinch() {
    let d0 = 0, f0 = 0;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    this.sc.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e.touches); f0 = this.fs; } }, { passive: true });
    this.sc.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); this.setFont(f0 * dist(e.touches) / d0); } }, { passive: false });
    this.sc.addEventListener('touchend', () => { d0 = 0; });
  }
}
