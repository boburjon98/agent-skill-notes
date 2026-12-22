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
  const title = await translateToUzbek(story.title);
  const what = await translateSentences(parts.slice(0, 2).length ? parts.slice(0, 2) : [story.summary || story.title]);
  const whySource = parts[2] || "";
  const why = whySource
    ? await translateSentences([whySource])
    : `${story.sourceName} manbasida chop etilgan. Batafsil ma'lumot asl maqolada.`;
  if (!title || !what) return null;
  return { title, what, why, who: "" };
}

export async function writeDigestFromSource(stories) {
  const items = [];
  for (const story of stories) {
    const title = await translateToUzbek(story.title);
    const source = sentences(story.body || story.summary)[0] || story.summary || story.title;
    const blurb = await translateSentences([source]);
    if (!title || !blurb) continue;
    items.push({ story, title, blurb });
  }
  return items;
}
