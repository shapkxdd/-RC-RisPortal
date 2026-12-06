# RisPortal — Telegram Mini App (IDE для Telegram-ботов)

Состав: `site/` — Mini App (GitHub Pages), `bot.py` — Telegram-бот, который выдаёт кнопки и открывает Mini App.

Mini App запускает Python прямо в браузере (Pyodide) и проверяет логику кода. Реальная работа бота (polling) возможна только на сервере.
Токены ботов не храните в коде сайта — только в переменной окружения на сервере/устройстве, где работает bot.py.
