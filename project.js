// Библиотеки бота и модель проекта (несколько файлов, хранится на устройстве).
export const LIBS = {
  aiogram: { name: 'aiogram', real: false, tpl: `import asyncio
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message

bot = Bot(token="123456:TEST")  # настоящий токен храните только на сервере
dp = Dispatcher()


@dp.message(CommandStart())
async def start(message: Message):
    await message.answer(f"Привет, {message.from_user.first_name}!")


@dp.message()
async def echo(message: Message):
    await message.answer(message.text)


async def main():
    await dp.start_polling(bot)


asyncio.run(main())
` },
  telebot: { name: 'pyTelegramBotAPI', real: false, tpl: `import telebot

bot = telebot.TeleBot("123456:TEST")  # токен храните только на сервере


@bot.message_handler(commands=["start"])
def start(message):
    bot.reply_to(message, f"Привет, {message.from_user.first_name}!")


@bot.message_handler(func=lambda m: True)
def echo(message):
    bot.send_message(message.chat.id, message.text)


bot.infinity_polling()
` },
  ptb: { name: 'python-telegram-bot', pkg: 'python-telegram-bot', real: true, tpl: `from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text("Привет!")


app = Application.builder().token("123456:TEST").build()  # токен храните только на сервере
app.add_handler(CommandHandler("start", start))

print("Обработчики зарегистрированы")
# На сервере: app.run_polling()
` },
  telethon: { name: 'Telethon', pkg: 'Telethon', real: true, tpl: `from telethon import TelegramClient, events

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
    this.key = 'risportal.project.v4.' + lib;
    this.files = { 'main.py': LIBS[lib].tpl };
    this.active = 'main.py';
    try {
      const s = JSON.parse(localStorage.getItem(this.key));
      if (s && s.files && typeof s.files['main.py'] === 'string') { this.files = s.files; if (s.active in s.files) this.active = s.active; }
    } catch (e) { /* хранилище недоступно — работаем в памяти */ }
  }
  get code() { return this.files[this.active]; }
  set code(v) { this.files[this.active] = v; this.save(); }
  names() { return Object.keys(this.files); }
  add(name, code = '') { this.files[name] = code; this.active = name; this.save(); }
  remove(name) { if (name === 'main.py') return; delete this.files[name]; if (this.active === name) this.active = 'main.py'; this.save(); }
  save() { try { localStorage.setItem(this.key, JSON.stringify({ files: this.files, active: this.active })); } catch (e) {} }
}
