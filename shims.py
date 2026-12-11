# shims.py — эмулятор Telegram для aiogram и pyTelegramBotAPI (без сети и потоков).
import sys, types as _t, json, asyncio, inspect, re, time, traceback
import js

def _post(d):
    js.postMessage(js.JSON.parse(json.dumps(d, ensure_ascii=False)))

class _Sim:
    engine = None
    mid = 0
    tasks = []
sim = _Sim()

def _next_id():
    sim.mid += 1
    return sim.mid

def _token_configured(token):
    # Проверяется только формат. Эмулятор не обращается к Telegram API.
    return bool(re.fullmatch(r'\d{6,}:[A-Za-z0-9_-]{20,}', str(token or '').strip()))

def say(text, markup=None, edit=None):
    mid = edit or _next_id()
    d = {'type': 'chat', 'who': 'bot', 'id': mid, 'text': str(text)}
    if edit:
        d['edit'] = True
    if markup is not None:
        d.update(markup._ui())
    _post(d)
    return mid

def toast(text):
    _post({'type': 'chat', 'toast': str(text)})

def _fake_run(main, *a, **k):
    sim.tasks.append(asyncio.ensure_future(main))
asyncio.run = _fake_run

def _mod(name, pkg=False, **a):
    m = _t.ModuleType(name)
    m.__dict__.update(a)
    if pkg:
        m.__path__ = []
    sys.modules[name] = m
    return m

# ---------- общие типы ----------
class _Obj:
    def __init__(self, **k):
        self.__dict__.update(k)

class User(_Obj): pass
class Chat(_Obj): pass
class BotCommand(_Obj):
    def __init__(self, command=None, description=None): self.command, self.description = command, description

def _user():
    return User(id=1000, first_name='Вы', last_name=None, username='you', is_bot=False, language_code='ru', full_name='Вы')

def _chat():
    return Chat(id=1000, type='private', first_name='Вы', username='you', title=None)

class InlineKeyboardButton:
    def __init__(self, text, callback_data=None, url=None, **k):
        self.text, self.callback_data, self.url = text, callback_data, url

class KeyboardButton:
    def __init__(self, text, **k):
        self.text = text

def _chunk(items, n):
    n = max(1, n or 3)
    return [list(items[i:i + n]) for i in range(0, len(items), n)]

class InlineKeyboardMarkup:
    def __init__(self, keyboard=None, row_width=3, inline_keyboard=None):
        self.inline_keyboard = [list(r) for r in (inline_keyboard or keyboard or [])]
        self.row_width = row_width
    def add(self, *btns, row_width=None):
        self.inline_keyboard += _chunk(btns, row_width or self.row_width)
        return self
    def row(self, *btns):
        self.inline_keyboard.append(list(btns))
        return self
    def _ui(self):
        return {'inline': [[{'t': b.text, 'd': b.callback_data, 'u': b.url} for b in r] for r in self.inline_keyboard]}

class ReplyKeyboardMarkup:
    def __init__(self, *a, keyboard=None, row_width=3, resize_keyboard=None, **k):
        self.keyboard = [list(r) for r in (keyboard or [])]
        self.row_width = row_width
    def add(self, *btns, row_width=None):
        self.keyboard += _chunk(btns, row_width or self.row_width)
        return self
    def row(self, *btns):
        self.keyboard.append(list(btns))
        return self
    def _ui(self):
        return {'reply': [[b if isinstance(b, str) else b.text for b in r] for r in self.keyboard]}

class ReplyKeyboardRemove:
    def __init__(self, *a, **k): pass
    def _ui(self):
        return {'reply': None}

# ---------- pyTelegramBotAPI ----------
class TMessage:
    def __init__(self, text, mid=None, content_type='text'):
        self.message_id = mid or _next_id()
        self.text, self.content_type, self.caption = text, content_type, None
        self.from_user, self.chat, self.date = _user(), _chat(), int(time.time())
        self.reply_to_message = self.photo = self.document = None

class TCallback:
    def __init__(self, data, mid, text):
        self.id, self.data, self.from_user = str(_next_id()), data, _user()
        self.message = TMessage(text, mid)

class TeleBot:
    def __init__(self, token=None, parse_mode=None, threaded=True, **k):
        self.token, self._mh, self._ch, self._next = token, [], [], {}
    def message_handler(self, commands=None, regexp=None, func=None, content_types=None, **k):
        def deco(f):
            self._mh.append((commands, regexp, func, content_types or ['text'], f))
            return f
        return deco
    def callback_query_handler(self, func=None, **k):
        def deco(f):
            self._ch.append((func, f))
            return f
        return deco
    def send_message(self, chat_id, text, parse_mode=None, reply_markup=None, **k):
        return TMessage(text, say(text, reply_markup))
    def reply_to(self, message, text, **k):
        return self.send_message(message.chat.id, text, **k)
    def edit_message_text(self, text, chat_id=None, message_id=None, reply_markup=None, **k):
        say(text, reply_markup, edit=message_id)
    def answer_callback_query(self, callback_query_id=None, text=None, show_alert=None, **k):
        if text:
            toast(text)
    def send_photo(self, chat_id, photo=None, caption=None, reply_markup=None, **k):
        return TMessage(caption or 'фото', say('🖼 ' + (caption or 'фото'), reply_markup))
    def send_document(self, chat_id, document=None, caption=None, reply_markup=None, **k):
        return TMessage(caption or 'файл', say('📎 ' + (caption or 'файл'), reply_markup))
    def register_next_step_handler(self, message, callback, *a, **k):
        self._next[message.chat.id] = (callback, a, k)
    def get_me(self):
        return User(id=1, first_name='TestBot', username='test_bot', is_bot=True)
    def delete_message(self, *a, **k): pass
    def send_chat_action(self, *a, **k): pass
    def set_my_commands(self, *a, **k): pass
    def remove_webhook(self, *a, **k): pass
    def delete_webhook(self, *a, **k): pass
    def stop_polling(self): pass
    def infinity_polling(self, *a, **k):
        sim.engine = self
        _post({'type': 'simready', 'lib': 'telebot', 'tokenConfigured': _token_configured(self.token)})
    polling = infinity_polling
    def _feed(self, ev):
        if ev['kind'] == 'text':
            m = TMessage(ev['text'])
            if m.chat.id in self._next:
                cb, a, k = self._next.pop(m.chat.id)
                return cb(m, *a, **k)
            for cmds, rx, fn, cts, f in self._mh:
                if 'text' not in cts:
                    continue
                ok = True
                if cmds is not None:
                    t = m.text or ''
                    ok = t.startswith('/') and t.split()[0][1:].split('@')[0] in cmds
                elif rx is not None:
                    ok = re.search(rx, m.text or '') is not None
                if ok and fn is not None:
                    ok = bool(fn(m))
                if ok:
                    return f(m)
        else:
            call = TCallback(ev['data'], ev.get('mid'), ev.get('text', ''))
            for fn, f in self._ch:
                if fn is None or fn(call):
                    return f(call)

_mod('telebot.types', Message=TMessage, CallbackQuery=TCallback, User=User, Chat=Chat, BotCommand=BotCommand,
     InlineKeyboardMarkup=InlineKeyboardMarkup, InlineKeyboardButton=InlineKeyboardButton,
     ReplyKeyboardMarkup=ReplyKeyboardMarkup, KeyboardButton=KeyboardButton, ReplyKeyboardRemove=ReplyKeyboardRemove)
_mod('telebot.apihelper', ApiException=type('ApiException', (Exception,), {}))
_mod('telebot', pkg=True, TeleBot=TeleBot, types=sys.modules['telebot.types'], apihelper=sys.modules['telebot.apihelper'])

# ---------- aiogram ----------
class _Magic:
    def __init__(self, ops=()):
        self._ops = tuple(ops)
    def __getattr__(self, n):
        if n.startswith('__'):
            raise AttributeError(n)
        if n == 'in_':
            return lambda c: _Magic(self._ops + (('in', c),))
        return _Magic(self._ops + (('a', n),))
    def __call__(self, *a, **k):
        return _Magic(self._ops + (('c', a, k),))
    def __eq__(self, o): return _Magic(self._ops + (('eq', o),))
    def __ne__(self, o): return _Magic(self._ops + (('ne', o),))
    __hash__ = object.__hash__
    def __invert__(self): return _Magic((('not', self),))
    def __and__(self, o): return _Magic((('and', self, o),))
    def __or__(self, o): return _Magic((('or', self, o),))
    def _eval(self, obj):
        v = obj
        for op in self._ops:
            k = op[0]
            if k == 'a': v = getattr(v, op[1], None)
            elif k == 'c': v = v(*op[1], **op[2]) if callable(v) else None
            elif k == 'eq': v = v == op[1]
            elif k == 'ne': v = v != op[1]
            elif k == 'in': v = v in op[1]
            elif k == 'not': return not op[1]._eval(obj)
            elif k == 'and': return bool(op[1]._eval(obj)) and bool(op[2]._eval(obj))
            elif k == 'or': return bool(op[1]._eval(obj)) or bool(op[2]._eval(obj))
        return bool(v)
F = _Magic()

class CommandObject(_Obj): pass

class Command:
    def __init__(self, *commands, **k):
        self.commands = [c for cs in commands for c in ([cs] if isinstance(cs, str) else cs)] + list(k.get('commands', []))
    def _check(self, m):
        t = getattr(m, 'text', None) or ''
        if not t.startswith('/'):
            return False
        parts = t.split(maxsplit=1)
        name = parts[0][1:].split('@')[0]
        if self.commands and name not in self.commands:
            return False
        m._command = CommandObject(command=name, args=parts[1] if len(parts) > 1 else None, prefix='/')
        return True

class CommandStart(Command):
    def __init__(self, *a, **k):
        super().__init__('start')

class AMessage:
    def __init__(self, text, bot, mid=None):
        self.message_id = mid or _next_id()
        self.text, self.bot, self.content_type, self.caption = text, bot, 'text', None
        self.from_user, self.chat, self.date = _user(), _chat(), int(time.time())
        self.photo = self.document = None
    async def answer(self, text, reply_markup=None, **k):
        return AMessage(text, self.bot, say(text, reply_markup))
    reply = answer
    async def edit_text(self, text, reply_markup=None, **k):
        say(text, reply_markup, edit=self.message_id)
        self.text = text
        return self
    async def answer_photo(self, photo=None, caption=None, reply_markup=None, **k):
        return AMessage(caption or 'фото', self.bot, say('🖼 ' + (caption or 'фото'), reply_markup))
    async def answer_document(self, document=None, caption=None, reply_markup=None, **k):
        return AMessage(caption or 'файл', self.bot, say('📎 ' + (caption or 'файл'), reply_markup))
    async def delete(self): pass
    async def edit_reply_markup(self, *a, **k): pass

class ACallback:
    def __init__(self, data, mid, text, bot):
        self.id, self.data, self.from_user, self.bot = str(_next_id()), data, _user(), bot
        self.message = AMessage(text, bot, mid)
    async def answer(self, text=None, show_alert=False, **k):
        if text:
            toast(text)

class Bot:
    def __init__(self, token=None, default=None, **k):
        self.token = token
        self.session = _Obj(close=self._close)
    async def _close(self): pass
    async def close(self): pass
    async def send_message(self, chat_id, text, reply_markup=None, **k):
        return AMessage(text, self, say(text, reply_markup))
    async def send_photo(self, chat_id, photo=None, caption=None, reply_markup=None, **k):
        return AMessage(caption or 'фото', self, say('🖼 ' + (caption or 'фото'), reply_markup))
    async def send_document(self, chat_id, document=None, caption=None, reply_markup=None, **k):
        return AMessage(caption or 'файл', self, say('📎 ' + (caption or 'файл'), reply_markup))
    async def edit_message_text(self, text, chat_id=None, message_id=None, reply_markup=None, **k):
        say(text, reply_markup, edit=message_id)
    async def answer_callback_query(self, callback_query_id=None, text=None, **k):
        if text:
            toast(text)
    async def get_me(self): return User(id=1, first_name='TestBot', username='test_bot', is_bot=True)
    async def delete_message(self, *a, **k): pass
    async def set_my_commands(self, *a, **k): pass
    async def delete_webhook(self, *a, **k): pass

class Router:
    def __init__(self, name=None):
        self._m, self._c, self._sub = [], [], []
    def message(self, *flt, **k):
        def deco(f):
            self._m.append((flt, f))
            return f
        return deco
    def callback_query(self, *flt, **k):
        def deco(f):
            self._c.append((flt, f))
            return f
        return deco
    def include_router(self, r):
        self._sub.append(r)
    def _all(self, kind):
        out = list(self._m if kind == 'm' else self._c)
        for r in self._sub:
            out += r._all(kind)
        return out

class Dispatcher(Router):
    async def start_polling(self, bot, *a, **k):
        sim.engine = _AEngine(self, bot)
        _post({'type': 'simready', 'lib': 'aiogram', 'tokenConfigured': _token_configured(getattr(bot, 'token', None))})

async def _match(flt, obj):
    for f in flt:
        if isinstance(f, _Magic):
            ok = f._eval(obj)
        elif hasattr(f, '_check'):
            ok = f._check(obj)
        elif callable(f):
            ok = f(obj)
            if inspect.isawaitable(ok):
                ok = await ok
        else:
            ok = bool(f)
        if not ok:
            return False
    return True

async def _invoke(f, obj, bot):
    params = list(inspect.signature(f).parameters.values())
    kw = {}
    for p in params[1:]:
        if p.name == 'bot': kw['bot'] = bot
        elif p.name == 'command': kw['command'] = getattr(obj, '_command', None)
        elif p.kind is p.VAR_KEYWORD or p.default is not p.empty: pass
        else: kw[p.name] = None
    r = f(obj, **kw) if params else f()
    if inspect.isawaitable(r):
        await r

class _AEngine:
    def __init__(self, dp, bot):
        self.dp, self.bot = dp, bot
    async def _feed(self, ev):
        if ev['kind'] == 'text':
            obj, items = AMessage(ev['text'], self.bot), self.dp._all('m')
        else:
            obj, items = ACallback(ev['data'], ev.get('mid'), ev.get('text', ''), self.bot), self.dp._all('c')
        for flt, f in items:
            if await _match(flt, obj):
                return await _invoke(f, obj, self.bot)

class _Builder:
    def __init__(self):
        self._rows = []
    def button(self, text, callback_data=None, url=None, **k):
        self._rows.append([InlineKeyboardButton(text, callback_data, url)])
        return self
    def add(self, *btns):
        if not self._rows:
            self._rows.append([])
        self._rows[-1] += list(btns)
        return self
    def row(self, *btns, width=None):
        self._rows += _chunk(list(btns), width or 8)
        return self
    def adjust(self, *sizes, repeat=False):
        flat = [b for r in self._rows for b in r]
        rows, i, n = [], 0, 0
        while i < len(flat):
            s = sizes[n] if n < len(sizes) else sizes[-1]
            rows.append(flat[i:i + s]); i += s; n += 1
        self._rows = rows
        return self
class InlineKeyboardBuilder(_Builder):
    def as_markup(self, **k):
        return InlineKeyboardMarkup(inline_keyboard=self._rows)
class ReplyKeyboardBuilder(_Builder):
    def button(self, text, **k):
        self._rows.append([KeyboardButton(text)])
        return self
    def as_markup(self, **k):
        return ReplyKeyboardMarkup(keyboard=self._rows)

class ParseMode:
    HTML, MARKDOWN, MARKDOWN_V2 = 'HTML', 'Markdown', 'MarkdownV2'

_mod('aiogram.types', Message=AMessage, CallbackQuery=ACallback, User=User, Chat=Chat, BotCommand=BotCommand,
     InlineKeyboardMarkup=InlineKeyboardMarkup, InlineKeyboardButton=InlineKeyboardButton,
     ReplyKeyboardMarkup=ReplyKeyboardMarkup, KeyboardButton=KeyboardButton, ReplyKeyboardRemove=ReplyKeyboardRemove)
_mod('aiogram.filters', Command=Command, CommandStart=CommandStart, CommandObject=CommandObject)
_mod('aiogram.utils.keyboard', InlineKeyboardBuilder=InlineKeyboardBuilder, ReplyKeyboardBuilder=ReplyKeyboardBuilder)
_mod('aiogram.utils', pkg=True, keyboard=sys.modules['aiogram.utils.keyboard'])
_mod('aiogram.enums', ParseMode=ParseMode)
_mod('aiogram.client.default', DefaultBotProperties=type('DefaultBotProperties', (_Obj,), {}))
_mod('aiogram.client', pkg=True, default=sys.modules['aiogram.client.default'])
_mod('aiogram', pkg=True, Bot=Bot, Dispatcher=Dispatcher, Router=Router, F=F, types=sys.modules['aiogram.types'],
     filters=sys.modules['aiogram.filters'], utils=sys.modules['aiogram.utils'], enums=sys.modules['aiogram.enums'],
     client=sys.modules['aiogram.client'])

async def _sim_feed(src):
    ev = json.loads(src)
    if sim.engine is None:
        _post({'type': 'chat', 'who': 'sys', 'text': 'Бот не запущен. Запустите код с polling.'})
        return json.dumps({'status': 'ok'})
    try:
        r = sim.engine._feed(ev)
        if inspect.isawaitable(r):
            await r
    except BaseException:
        traceback.print_exc()
        _post({'type': 'chat', 'who': 'sys', 'text': '⚠ Ошибка в обработчике, подробности во вкладке «Консоль».'})
    return json.dumps({'status': 'ok'})
