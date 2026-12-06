import { highlight } from './highlight.js';

const KW = 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ');
const BI = 'abs all any bin bool bytes callable chr dict dir divmod enumerate eval exec filter float format getattr globals hasattr hash hex id input int isinstance iter len list locals map max min next object oct open ord pow print range repr reversed round set setattr slice sorted str sum super tuple type vars zip self Exception ValueError TypeError KeyError IndexError AttributeError RuntimeError NameError ImportError __name__ __init__ __main__'.split(' ');
const BOT = 'telebot TeleBot message_handler callback_query_handler reply_to infinity_polling polling ReplyKeyboardRemove aiogram asyncio Bot Dispatcher Router Message CallbackQuery types filters F CommandStart Command InlineKeyboardMarkup InlineKeyboardButton ReplyKeyboardMarkup KeyboardButton start_polling BOT_TOKEN os logging json'.split(' ');
const GEN = 'append extend insert remove pop clear sort reverse index count items keys values get update setdefault join split strip lstrip rstrip lower upper title capitalize replace startswith endswith find format encode decode isdigit isalpha copy'.split(' ');
const MEM = {
  message: 'content_type reply_to_message answer reply text from_user chat message_id date answer_photo answer_document delete edit_text photo caption forward'.split(' '),
  call: 'data message from_user answer id'.split(' '),
  bot: 'message_handler callback_query_handler reply_to send_message send_photo send_document edit_message_text answer_callback_query delete_message send_chat_action register_next_step_handler infinity_polling polling remove_webhook get_me set_my_commands token'.split(' '),
  chat: 'id type title username first_name'.split(' '),
  from_user: 'id username first_name last_name is_bot language_code'.split(' '),
  telebot: 'TeleBot types apihelper util'.split(' '),
  dp: 'message callback_query start_polling include_router startup shutdown'.split(' '),
  F: 'text data photo from_user'.split(' '),
  types: 'ReplyKeyboardRemove Message CallbackQuery InlineKeyboardButton InlineKeyboardMarkup ReplyKeyboardMarkup KeyboardButton BotCommand'.split(' '),
  filters: 'Command CommandStart StateFilter'.split(' '),
  os: 'environ getenv path listdir getcwd makedirs remove'.split(' '),
  asyncio: 'run sleep gather create_task get_event_loop Queue wait_for'.split(' '),
  json: 'dumps loads dump load'.split(' '),
  time: 'time sleep strftime perf_counter'.split(' '),
  random: 'randint choice random shuffle sample randrange'.split(' '),
  re: 'match search findall sub compile split'.split(' '),
  datetime: 'datetime date timedelta now today'.split(' '),
  logging: 'basicConfig info debug warning error getLogger INFO DEBUG'.split(' ')
};
const ALIAS = { msg: 'message', m: 'message', callback: 'call', query: 'call', cb: 'call' };
const SNIPS = {
  tbot: `import os
import telebot

bot = telebot.TeleBot(os.environ.get("BOT_TOKEN", "123456:TEST"), threaded=False)

@bot.message_handler(commands=["start"])
def start(message):
    bot.reply_to(message, "Привет!")

@bot.message_handler(func=lambda m: True)
def echo(message):
    bot.send_message(message.chat.id, message.text)

bot.infinity_polling()`,
  tbhandler: `@bot.message_handler(commands=["help"])
def help_cmd(message):
    bot.reply_to(message, "Помощь")`,
  aiobot: `import asyncio
import os
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message

dp = Dispatcher()

@dp.message(CommandStart())
async def start(message: Message):
    await message.answer("Привет!")

async def main():
    bot = Bot(token=os.environ["BOT_TOKEN"])
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())`,
  handler: `@dp.message()
async def handler(message: Message):
    await message.answer(message.text)`,
  ifmain: `if __name__ == "__main__":
    main()`,
  tryx: `try:
    pass
except Exception as e:
    print(e)`
};
const KIND = { file: 'код', keyword: 'ключ.', builtin: 'встроенное', method: 'метод', member: 'метод', bot: 'aiogram', snippet: 'шаблон' };

export function candidates(code, prefix, afterDot, owner) {
  const found = new Map();
  const add = (w, kind) => { if (!found.has(w)) found.set(w, kind); };
  if (afterDot) {
    (MEM[owner] || []).forEach(w => add(w, 'member'));
    for (const m of code.matchAll(/\.([A-Za-z_]\w*)/g)) add(m[1], 'file');
    GEN.forEach(w => add(w, 'method'));
  } else {
    for (const m of code.matchAll(/[A-Za-z_]\w*/g)) add(m[0], 'file');
    KW.forEach(w => add(w, 'keyword')); BI.forEach(w => add(w, 'builtin')); BOT.forEach(w => add(w, 'bot'));
    if (prefix.length > 1) Object.keys(SNIPS).forEach(w => add(w, 'snippet'));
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
  constructor(project) {
    const $ = id => document.getElementById(id);
    this.ta = $('ta'); this.hl = $('hl'); this.gut = $('gutter'); this.sc = $('scroller'); this.band = $('errBand');
    this.hband = document.createElement('div'); this.hband.className = 'errband hint'; this.hband.hidden = true; this.band.after(this.hband);
    this.project = project; this.errLine = 0; this.hintLine = 0; this._n = 0; this.ac = null;
    let fs = 14;
    try { fs = +localStorage.getItem('risportal.fs') || 14; } catch (e) {}
    this.setFont(fs);
    this.ta.value = project.code; this.render();
    this.pop = document.createElement('div'); this.pop.className = 'ac'; this.pop.hidden = true;
    this.ta.parentElement.append(this.pop);
    this.pop.addEventListener('pointerdown', ev => { ev.preventDefault(); const it = ev.target.closest('.ac-i'); if (it) this.accept(+it.dataset.i); });
    this.ta.addEventListener('click', () => { this.hideAc(); this.updatePos(); });
    this.ta.addEventListener('blur', () => this.hideAc());
    this.ta.addEventListener('input', () => {
      project.code = this.ta.value; this.clearError(); this.render();
      if (this._skip) this._skip = false; else this.suggest();
    });
    document.addEventListener('selectionchange', () => { if (document.activeElement === this.ta) this.updatePos(); });
    this.ta.addEventListener('beforeinput', e => {
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); this.newline(); }
    });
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
    this._pinch(); this.updatePos();
  }
  get value() { return this.ta.value; }
  get lh() { return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--lh')); }
  insert(t) {
    this.ta.focus();
    if (!document.execCommand('insertText', false, t)) {
      this.ta.setRangeText(t, this.ta.selectionStart, this.ta.selectionEnd, 'end');
      this.ta.dispatchEvent(new Event('input'));
    }
  }
  insertPair(t, back) {
    const v = this.ta.value, p = this.ta.selectionStart, next = v[p];
    this.ta.focus();
    if (this.ta.selectionEnd === p && ((t.length === 1 && !back && next === t) || (t.length === 2 && t[0] === t[1] && next === t[0]))) {
      this.ta.setSelectionRange(p + 1, p + 1); return;
    }
    this.insert(t);
    if (back) { const q = this.ta.selectionStart - back; this.ta.setSelectionRange(q, q); }
  }
  undo(redo) { this.ta.focus(); document.execCommand(redo ? 'redo' : 'undo'); }
  newline() {
    const v = this.ta.value, p = this.ta.selectionStart;
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0;
    const line = v.slice(ls, p);
    let ind = line.match(/^[ \t]*/)[0];
    if (/:\s*(#.*)?$/.test(line)) ind += '    ';
    this.insert('\n' + ind);
  }
  dedent() {
    const v = this.ta.value, p = this.ta.selectionStart;
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0;
    const m = v.slice(ls).match(/^ {1,4}/);
    if (!m) return;
    this.ta.setSelectionRange(ls, ls + m[0].length);
    document.execCommand('delete');
    const np = Math.max(ls, p - m[0].length);
    this.ta.setSelectionRange(np, np);
  }
  updatePos() {
    const p = this.ta.selectionStart, before = this.ta.value.slice(0, p);
    const ln = before.split('\n').length, col = p - (before.lastIndexOf('\n') + 1) + 1;
    const el = document.getElementById('stPos'); if (el) el.textContent = `Ln ${ln}, Col ${col}`;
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
    r.setProperty('--fs', this.fs + 'px');
    r.setProperty('--lh', Math.round(this.fs * 1.55) + 'px');
    try { localStorage.setItem('risportal.fs', this.fs); } catch (e) {}
  }
  markError(line) {
    if (!line) return;
    this.errLine = line; this.band.hidden = false; this.band.style.setProperty('--ln', line);
    this._gutter(this._n); this.scrollTo(line);
  }
  markHint(line) {
    if (!line) return;
    this.hintLine = line; this.hband.hidden = false; this.hband.style.setProperty('--ln', line); this._gutter(this._n);
  }
  scrollTo(line) { this.sc.scrollTo({ top: Math.max(0, (line - 1) * this.lh - 60), behavior: 'smooth' }); }
  clearError() {
    if (!this.errLine && !this.hintLine) return;
    this.errLine = 0; this.hintLine = 0; this.band.hidden = true; this.hband.hidden = true; this._gutter(this._n);
  }
  suggest() {
    const v = this.ta.value, p = this.ta.selectionStart;
    if (p !== this.ta.selectionEnd) return this.hideAc();
    const ls = p ? v.lastIndexOf('\n', p - 1) + 1 : 0;
    const before = v.slice(ls, p);
    const m = before.match(/[A-Za-z_]\w*$/);
    if (!m || before.includes('#')) return this.hideAc();
    const head = before.slice(0, before.length - m[0].length);
    const afterDot = head.endsWith('.');
    const mo = head.match(/([A-Za-z_]\w*)\.$/);
    const owner = mo ? (ALIAS[mo[1]] || mo[1]) : '';
    const own = v.slice(0, p - m[0].length) + v.slice(p);
    const items = candidates(own, m[0], afterDot, owner);
    if (!items.length) return this.hideAc();
    this.ac = { items, sel: 0, prefix: m[0], line: v.slice(0, p).split('\n').length - 1, col: head.length };
    this.showAc();
  }
  showAc() {
    const a = this.ac, pop = this.pop;
    pop.innerHTML = a.items.map((it, i) =>
      `<div class="ac-i${i === a.sel ? ' sel' : ''}" data-i="${i}"><span><b>${it.w.slice(0, a.prefix.length)}</b>${it.w.slice(a.prefix.length)}</span><small>${KIND[it.kind]}</small></div>`).join('');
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
      const v = this.ta.value, ls = v.lastIndexOf('\n', p - 1) + 1;
      const ind = v.slice(ls).match(/^[ \t]*/)[0];
      this.insert(SNIPS[it.w].replace(/\n/g, '\n' + ind));
    } else this.insert(it.w);
  }
  _pinch() {
    let d0 = 0, f0 = 0;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    this.sc.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e.touches); f0 = this.fs; } }, { passive: true });
    this.sc.addEventListener('touchmove', e => {
      if (e.touches.length === 2 && d0) { e.preventDefault(); this.setFont(f0 * dist(e.touches) / d0); }
    }, { passive: false });
    this.sc.addEventListener('touchend', () => { d0 = 0; });
  }
}
