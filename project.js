// Библиотеки, доступные в боте. pkg — имя для pip, tpl — стартовый main.py.
export const LIBS = {
  aiogram: { name: 'aiogram', pkg: 'aiogram', tpl: `from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message

bot = Bot(token="123456:TEST")  # настоящий токен храните только на сервере
dp = Dispatcher()

@dp.message(CommandStart())
async def start(message: Message):
    await message.answer("Привет!")

print("Обработчики зарегистрированы")
# На сервере: asyncio.run(dp.start_polling(bot))
` },
  telebot: { name: 'pyTelegramBotAPI', pkg: 'pyTelegramBotAPI', tpl: `import telebot

bot = telebot.TeleBot("123456:TEST", threaded=False)  # настоящий токен храните только на сервере

@bot.message_handler(commands=["start"])
def start(message):
    bot.reply_to(message, "Привет!")

print("Обработчики зарегистрированы")
# На сервере: bot.infinity_polling()
` },
  ptb: { name: 'python-telegram-bot', pkg: 'python-telegram-bot', tpl: `from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text("Привет!")

app = Application.builder().token("123456:TEST").build()  # токен храните только на сервере
app.add_handler(CommandHandler("start", start))

print("Обработчики зарегистрированы")
# На сервере: app.run_polling()
` },
  telethon: { name: 'Telethon', pkg: 'Telethon', tpl: `from telethon import TelegramClient, events

# api_id и api_hash берутся на my.telegram.org и хранятся только на сервере
client = TelegramClient("session", 12345, "0123456789abcdef0123456789abcdef")

@client.on(events.NewMessage(pattern="/start"))
async def start(event):
    await event.respond("Привет!")

print("Обработчики зарегистрированы")
# На сервере: client.start(bot_token=...); client.run_until_disconnected()
` }
};

export class Project {
  constructor(lib) {
    this.key = 'risportal.project.v3.' + lib;
    this.files = { 'main.py': LIBS[lib].tpl };
    this.active = 'main.py';
    try {
      const s = JSON.parse(localStorage.getItem(this.key));
      if (s && s.files && typeof s.files['main.py'] === 'string') { this.files = s.files; }
    } catch (e) { /* хранилище недоступно — работаем в памяти */ }
  }
  get code() { return this.files[this.active]; }
  set code(v) { this.files[this.active] = v; this.save(); }
  save() { try { localStorage.setItem(this.key, JSON.stringify({ files: this.files })); } catch (e) {} }
}
