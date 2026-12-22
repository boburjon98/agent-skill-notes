import { decodeEntities } from "./text.js";

function sentences(text) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 40);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function translateToUzbek(text) {
  const input = String(text ?? "").trim().slice(0, 450);
  if (!input) return "";
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", input);
  url.searchParams.set("langpair", "en|uz");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url);
    if (response.status === 429) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (!response.ok) return input;
    const payload = await response.json();
    const translated = decodeEntities(payload.responseData?.translatedText ?? "").trim();
    if (translated && Number(payload.responseStatus) === 200) return translated;
    return input;
  }
  return input;
}

async function translateSentences(parts) {
  const translated = [];
  for (const part of parts) {
    const text = await translateToUzbek(part);
    if (text) translated.push(/[.!?]$/.test(text) ? text : `${text}.`);
  }
  return translated.join(" ");
}

export async function writeBreakingFromSource(story) {
  const parts = sentences(story.body || story.summary || story.title);
  let title = await translateToUzbek(story.title);
  if (/^introducing\s+/i.test(story.title)) title = title.replace(/\s+bilan tanishing\.?$/i, " taqdim etildi");
  const hook = await translateToUzbek(parts[0] || story.summary || story.title);
  const detail = parts[1] ? await translateToUzbek(parts[1]) : "";
  if (!title || !hook) return null;
  return { title, hook, detail };
}

export async function writeDigestFromSource(stories) {
  const items = [];
  for (const story of stories) {
    let title = await translateToUzbek(story.title);
    if (/^introducing\s+/i.test(story.title)) title = title.replace(/\s+bilan tanishing\.?$/i, " taqdim etildi");
    const source = sentences(story.body || story.summary)[0] || story.summary || story.title;
    const blurb = await translateToUzbek(source);
    if (!title || !blurb) continue;
    items.push({ story, title, blurb });
  }
  return items;
}
