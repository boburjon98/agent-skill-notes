import { escapeHtml } from "./text.js";

function handleLine() {
  const handle = process.env.CHANNEL_HANDLE?.trim() || "@ai_uzbekiston";
  if (!handle) return "";
  return `\n\n${escapeHtml(handle.startsWith("@") ? handle : `@${handle}`)}`;
}

export function formatBreaking(story, copy) {
  const who = copy.who ? `\n\n<b>Kimga ta’sir qiladi:</b> ${escapeHtml(copy.who)}` : "";
  return [
    "⚡️ <b>Tezkor</b>",
    "",
    `<b>${escapeHtml(copy.title)}</b>`,
    "",
    `<b>Nima bo‘ldi:</b> ${escapeHtml(copy.what)}`,
    "",
    `<b>Nega muhim:</b> ${escapeHtml(copy.why)}${who}`,
    "",
    `Manba: ${escapeHtml(story.sourceName)}`,
    escapeHtml(story.url),
  ].join("\n") + handleLine();
}

export function formatDigest(items, slotLabel, dateLabel) {
  const lines = [`<b>AI dayjest · ${escapeHtml(dateLabel)} · ${escapeHtml(slotLabel)}</b>`, ""];
  items.forEach((item, index) => {
    lines.push(`${index + 1}. <b>${escapeHtml(item.title)}</b>`);
    lines.push(escapeHtml(item.blurb));
    lines.push(`${escapeHtml(item.story.sourceName)} · ${escapeHtml(item.story.url)}`);
    lines.push("");
  });
  return lines.join("\n").trim() + handleLine();
}
