export const DEFAULT_CHAT_ID = "@ai_uzbekiston";

export function normalizeChatId(value) {
  const chatId = String(value ?? "").trim() || DEFAULT_CHAT_ID;
  if (/^-100\d+$/.test(chatId)) return chatId;
  if (/^@[A-Za-z0-9_]{5,}$/.test(chatId)) return chatId;
  return "";
}

export function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && normalizeChatId(process.env.TELEGRAM_CHAT_ID));
}

export async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = normalizeChatId(process.env.TELEGRAM_CHAT_ID);
  if (!token || !chatId) throw new Error("TELEGRAM_BOT_TOKEN va @ai_uzbekiston kanali kerak");
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: false,
    }),
  });
  const payload = await response.json();
  if (!payload.ok) throw new Error(payload.description || "Telegram xabar yuborilmadi");
  return payload.result?.message_id;
}
