const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN kerak");
  process.exit(1);
}

const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
const payload = await response.json();
if (!payload.ok) {
  console.error(payload.description || "getUpdates ishlamadi");
  process.exit(1);
}

const chats = new Map();
for (const update of payload.result ?? []) {
  const chat = update.channel_post?.chat || update.my_chat_member?.chat || update.message?.chat;
  if (!chat || chat.type !== "channel") continue;
  chats.set(String(chat.id), {
    id: chat.id,
    title: chat.title ?? "",
    username: chat.username ?? null,
  });
}

if (chats.size === 0) {
  console.log("Kanal topilmadi. Botni private kanalga admin qiling, kanalga bitta xabar yozing, keyin qayta ishga tushiring.");
  process.exit(0);
}

for (const chat of chats.values()) {
  const visibility = chat.username ? `ochiq @${chat.username}` : "private";
  console.log(`${chat.id}\t${chat.title}\t${visibility}`);
}
