import os
from aiohttp import web
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message, WebAppInfo
from aiogram.utils.keyboard import ReplyKeyboardBuilder

TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "")  # HTTPS address, e.g. https://your-domain.example

if not TOKEN:
    raise RuntimeError("Set BOT_TOKEN environment variable.")
if not WEBAPP_URL.startswith("https://"):
    raise RuntimeError("Set WEBAPP_URL to your public HTTPS address.")

bot = Bot(TOKEN)
dp = Dispatcher()

@dp.message(CommandStart())
async def start(message: Message):
    kb = ReplyKeyboardBuilder()
    kb.button(text="⚔️ Играть в Fantasy Guild", web_app=WebAppInfo(url=WEBAPP_URL))
    kb.adjust(1)
    await message.answer(
        "Добро пожаловать в Fantasy Guild!\n"
        "Нажми кнопку ниже, чтобы открыть игровое окно прямо в Telegram.",
        reply_markup=kb.as_markup(resize_keyboard=True)
    )

async def health(_request):
    return web.Response(text="Fantasy Guild bot is running.")

async def main():
    app = web.Application()
    app.router.add_get("/", health)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "0.0.0.0", int(os.getenv("PORT", "8080")))
    await site.start()
    await dp.start_polling(bot)

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
