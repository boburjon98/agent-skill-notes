import { fetchText } from "./http.js";
import { stripTags } from "./text.js";

function meta(html, key) {
  const property = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"));
  if (property) return stripTags(property[1]);
  const reversed = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, "i"));
  return reversed ? stripTags(reversed[1]) : "";
}

export function extractArticle(html) {
  const description = meta(html, "og:description") || meta(html, "description");
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  const paragraphs = [];
  for (const match of cleaned.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = stripTags(match[1]);
    if (text.length < 70) continue;
    if (/opens in a new window|cookie|subscribe|sign up|daily email digest|homepage feed/i.test(text)) continue;
    if (paragraphs.includes(text)) continue;
    paragraphs.push(text);
    if (paragraphs.length >= 6) break;
  }
  return [description, ...paragraphs]
    .filter(Boolean)
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(" ")
    .slice(0, 2800);
}

export async function enrichStory(story) {
  try {
    const html = await fetchText(story.url, { timeoutMs: 15000, maxBytes: 900_000 });
    const body = extractArticle(html);
    return { ...story, body: body || story.summary };
  } catch {
    return { ...story, body: story.summary };
  }
}
