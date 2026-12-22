import { significantNumbers } from "./text.js";
import { writeBreakingFromSource, writeDigestFromSource } from "./translate.js";

function config() {
  const apiKey = process.env.LLM_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim() || "";
  const baseUrl = (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL?.trim() || "gpt-4.1-mini";
  return { apiKey, baseUrl, model };
}

export function llmConfigured() {
  return config().apiKey !== "";
}

async function chat(messages) {
  const { apiKey, baseUrl, model } = config();
  if (!apiKey) throw new Error("LLM_API_KEY yoki OPENAI_API_KEY kerak");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages,
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`LLM ${response.status}: ${detail.slice(0, 300)}`);
  }
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM javobi bo'sh");
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/```$/, "");
  return JSON.parse(trimmed);
}

function sourceBlob(story) {
  return `${story.title}\n${story.summary}\n${story.body ?? ""}`;
}

function numbersAreGrounded(output, story) {
  const allowed = significantNumbers(sourceBlob(story));
  for (const number of significantNumbers(output)) {
    if (!allowed.has(number) && !allowed.has(number.replace("%", ""))) return false;
  }
  return true;
}

const STYLE = `Sen o'zbek tilidagi AI yangiliklar muharririsan.
Lotin yozuvida, aniq va qisqa yoz. Reklama ohangi, undov va bo'rttirish yo'q.
Faqat berilgan manba matnidagi faktlarni ishlat. Raqam, ism, sana yoki iqtibosni o'ylab topma.
Agar matnda fakt yetarli bo'lmasa, umumiy gap bilan to'ldirma: skip=true qaytar.
Har bir yangilikda nima bo'lgani va nima uchun muhimligi bo'lsin.`;

export async function writeBreaking(story) {
  if (!llmConfigured()) return writeBreakingFromSource(story);
  const result = await chat([
    { role: "system", content: STYLE },
    {
      role: "user",
      content: `Quyidagi yangilikdan qisqa post yoz. JSON qaytar:
{"skip":false,"topic":"...","title":"...","hook":"...","detail":"..."}
topic: bitta so'z, masalan Modellar, Agentlar, Xavfsizlik.
title: 1 qator, 80 belgigacha.
hook: 1 gap, nima o'zgardi.
detail: 1 gap, o'quvchi nima uchun ochishi kerak. Fakt bo'lmasa bo'sh qoldir.

Manba: ${story.sourceName}
Sarlavha: ${story.title}
URL: ${story.url}
Matn:
${sourceBlob(story).slice(0, 3500)}`,
    },
  ]);
  if (result.skip) return null;
  const packed = `${result.title} ${result.hook} ${result.detail}`;
  if (!result.title || !result.hook) return null;
  if (!numbersAreGrounded(packed, story)) return null;
  return {
    topic: String(result.topic ?? "").trim(),
    title: String(result.title).trim(),
    hook: String(result.hook).trim(),
    detail: String(result.detail ?? "").trim(),
  };
}

export async function writeDigest(stories, slotLabel, dateLabel) {
  if (!llmConfigured()) return writeDigestFromSource(stories);
  const dossier = stories
    .map(
      (story, index) =>
        `#${index + 1}\nManba: ${story.sourceName}\nSarlavha: ${story.title}\nMatn: ${(story.body || story.summary).slice(0, 900)}`,
    )
    .join("\n\n");
  const result = await chat([
    { role: "system", content: STYLE },
    {
      role: "user",
      content: `Bugungi ${dateLabel}, ${slotLabel} dayjesti uchun har bir yangilikni o'zbekcha yoz.
JSON: {"items":[{"n":1,"skip":false,"title":"...","blurb":"..."}]}
title 70 belgigacha. blurb 1 gap: nima bo'ldi.
Fakt yetmasa o'sha element uchun skip=true.

${dossier}`,
    },
  ]);
  const items = [];
  for (const item of result.items ?? []) {
    const story = stories[Number(item.n) - 1];
    if (!story || item.skip || !item.title || !item.blurb) continue;
    if (!numbersAreGrounded(`${item.title} ${item.blurb}`, story)) continue;
    items.push({ story, title: String(item.title).trim(), blurb: String(item.blurb).trim() });
  }
  return items;
}
