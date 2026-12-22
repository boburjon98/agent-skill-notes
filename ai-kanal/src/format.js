import { escapeHtml } from "./text.js";

function handleLine() {
  const handle = process.env.CHANNEL_HANDLE?.trim() || "@ai_uzbekiston";
  return `\n\n${escapeHtml(handle.startsWith("@") ? handle : `@${handle}`)}`;
}

export function clip(text, max) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
  return `${(stop > 40 ? cut.slice(0, stop) : cut).trim()}…`;
}

export function topicOf(story) {
  const text = `${story.title ?? ""} ${story.summary ?? ""}`.toLowerCase();
  if (/agent/.test(text)) return "Agentlar";
  if (/security|xavfsiz|cyber/.test(text)) return "Xavfsizlik";
  if (/claude|gpt|gemini|opus|sonnet|model/.test(text)) return "Modellar";
  if (/search|qidiruv|traffic/.test(text)) return "Qidiruv";
  if (/openai|anthropic|google|meta|nvidia/.test(text)) return "Kompaniyalar";
  return "AI";
}

function readLink(story) {
  const host = (() => {
    try {
      return new URL(story.url).hostname.replace(/^www\./, "");
    } catch {
      return story.sourceName;
    }
  })();
  return `<a href="${escapeHtml(story.url)}">Ochib o‘qish · ${escapeHtml(host)}</a>`;
}

export function formatBreaking(story, copy) {
  const topic = copy.topic || topicOf(story);
  const title = clip(copy.title, 90);
  const hook = clip(copy.hook || copy.what, 180);
  const detail = clip(copy.detail || "", 140);
  const lines = [`<b>${escapeHtml(topic)}</b>`, "", `<b>${escapeHtml(title)}</b>`, escapeHtml(hook)];
  if (detail) lines.push("", escapeHtml(detail));
  lines.push("", readLink(story));
  return lines.join("\n") + handleLine();
}

export function formatDigest(items, slotLabel, dateLabel) {
  const lines = [`<b>${escapeHtml(dateLabel)} · ${escapeHtml(slotLabel)} to‘plam</b>`, ""];
  items.forEach((item, index) => {
    lines.push(`<b>${index + 1}. ${escapeHtml(clip(item.title, 80))}</b>`);
    lines.push(escapeHtml(clip(item.blurb, 120)));
    lines.push(readLink(item.story));
    lines.push("");
  });
  return lines.join("\n").trim() + handleLine();
}
