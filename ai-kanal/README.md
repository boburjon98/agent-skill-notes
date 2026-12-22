# AI kanal

O‘zbek tilidagi Telegram kanal uchun yangilik xizmati.

Kanal kuniga 3 marta dayjest beradi: Toshkent vaqti bilan 08:00, 14:00 va 21:00. Muhim yangilik esa dayjestni kutmasdan, manba chiqqanidan keyingi tekshiruvda yuboriladi. Tekshiruv har 10 daqiqada ishlaydi.

[@aimastava](https://t.me/aimastava) dagi dayjest ko‘pincha faqat sarlavhalar ro‘yxati. Bu kanal har bir yangilikda nima bo‘lgani, nega muhimligi va asl manbani beradi. Bir xil xabar ikki marta chiqmaydi. Matndagi raqam manbada bo‘lmasa, post yuborilmaydi.

## Nima yig‘iladi

Rasmiy manbalar: OpenAI, Anthropic, Google AI, Google DeepMind, Google Research, Hugging Face, NVIDIA.

Matbuot: The Verge, Ars Technica, MIT Technology Review, WIRED, BBC Technology, Simon Willison.

Hacker News faqat bosh sahifada va yuqori ball olgan AI xabarlari uchun.

Tips, ish e’lonlari va ofis ochilishi kabi past qiymatli xabarlar tezkor post bo‘lmaydi.

## Kanalni ulash

Kanal public bo‘ladi: uni `t.me` havolasi va qidiruv orqali topish mumkin. Telegram kanalini va botni o‘zingiz ochasiz. Bu qadamlar telefonda bajariladi.

1. Telegramda yangi kanal oching. Nomi, masalan, `AI Yangilik`. Turi: **Public**. Username qo‘ying, masalan `@aiyangilik`.
2. [@BotFather](https://t.me/BotFather) ga kiring, `/newbot` yuboring, bot tokenini oling.
3. Botni kanalga admin qiling va xabar yuborish huquqini bering.
4. `TELEGRAM_CHAT_ID` — kanal username’i, `@` bilan. Masalan `@aiyangilik`.
5. GitHub repo sozlamalarida Actions secrets qo‘ying:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
   - `LLM_API_KEY`
6. Ixtiyoriy Variables:
   - `CHANNEL_HANDLE` — post oxiriga qo‘yiladigan kanal nomi, masalan `@aiyangilik`.
   - `LLM_BASE_URL` — standart `https://api.openai.com/v1`. xAI uchun `https://api.x.ai/v1`
   - `LLM_MODEL` — standart `gpt-4.1-mini`
7. Ushbu o‘zgarish `main` ga kirgach, jadval ishga tushadi. Birinchi tekshiruvni Actions sahifasidan `AI kanal` workflow orqali qo‘lda ham ishga tushirish mumkin.

Tokenni chatga yozmang. Faqat GitHub Secrets ga qo‘ying.

## Mahalliy tekshiruv

```bash
cd ai-kanal
npm test
node src/run.js --mode collect
```

Kanal username’ini bot orqali ham ko‘rish mumkin. Token muhitda bo‘lsin, chatga yozilmasin:

```bash
export TELEGRAM_BOT_TOKEN=...
npm run chat-id
```

Kalitlar berilganda:

```bash
export LLM_API_KEY=...
export TELEGRAM_BOT_TOKEN=...
export TELEGRAM_CHAT_ID=...
node src/run.js --mode auto --dry-run
```

`--dry-run` postni chop etadi, kanalga yubormaydi.
