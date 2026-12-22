import { mkdir, writeFile } from "node:fs/promises";
import { enrichStory } from "./article.js";
import { RSS_SOURCES } from "./config.js";
import { collectStories } from "./feeds.js";
import { formatBreaking, formatDigest } from "./format.js";
import { llmConfigured, writeBreaking, writeDigest } from "./llm.js";
import { dedupeStories, isAiRelated, scoreStory, selectBreaking, selectDigest } from "./rank.js";
import { digestDue, digestWindowStart, formatUzbekDate } from "./schedule.js";
import { alreadyPosted, loadState, markPosted, saveState } from "./state.js";
import { sendTelegram, telegramConfigured } from "./telegram.js";

function arg(name) {
  return process.argv.includes(name);
}

function modeArg() {
  const index = process.argv.indexOf("--mode");
  return index >= 0 ? process.argv[index + 1] : "auto";
}

function sourceFilter(story) {
  const source = RSS_SOURCES.find((item) => item.id === story.sourceId);
  return source?.filterAi ?? false;
}

async function relevantStories(now) {
  const collected = await collectStories();
  const filtered = collected.stories.filter((story) => isAiRelated(story, sourceFilter(story)));
  const unique = dedupeStories(filtered).sort((a, b) => scoreStory(b, now) - scoreStory(a, now));
  return { ...collected, unique };
}

async function enrichTop(stories, limit) {
  const chosen = stories.slice(0, limit);
  const enriched = [];
  for (const story of chosen) enriched.push(await enrichStory(story));
  return enriched;
}

async function publish(text, dryRun) {
  if (dryRun || !telegramConfigured()) {
    console.log("\n----- POST -----\n");
    console.log(text);
    return null;
  }
  return sendTelegram(text);
}

async function runBreaking({ dryRun, state, now, stories }) {
  if (!llmConfigured()) throw new Error("Tezkor post uchun LLM_API_KEY kerak");
  const fresh = selectBreaking(stories, now).filter((story) => !alreadyPosted(state, story)).slice(0, 6);
  const enriched = await enrichTop(fresh, 6);
  let sent = 0;
  for (const story of enriched) {
    if (sent >= 3) break;
    const copy = await writeBreaking(story);
    if (!copy) {
      console.log(`o'tkazildi: ${story.title}`);
      continue;
    }
    const text = formatBreaking(story, copy);
    await publish(text, dryRun);
    if (!dryRun) {
      markPosted(state, story, "breaking");
      await saveState(state);
    }
    sent += 1;
  }
  return sent;
}

async function runDigest({ dryRun, state, now, stories, slot }) {
  if (!llmConfigured()) throw new Error("Dayjest uchun LLM_API_KEY kerak");
  const windowStart = digestWindowStart(slot, now);
  const picked = selectDigest(stories, windowStart, now);
  if (picked.length === 0) {
    console.log("Dayjest uchun yangi yangilik yo'q");
    return 0;
  }
  const enriched = await enrichTop(picked, 8);
  const items = await writeDigest(enriched, slot.label, formatUzbekDate(now));
  if (items.length === 0) {
    console.log("Dayjest matni tayyorlanmadi");
    return 0;
  }
  const text = formatDigest(items, slot.label, formatUzbekDate(now));
  await publish(text, dryRun);
  if (!dryRun) {
    state.digests[slot.key] = { at: now.toISOString(), count: items.length };
    for (const item of items) {
      if (!alreadyPosted(state, item.story)) markPosted(state, item.story, "digest");
    }
    await saveState(state);
  }
  return items.length;
}

async function writePreview(stories, sources) {
  await mkdir("preview", { recursive: true });
  const lines = ["# AI kanal preview", "", "## Manbalar", ""];
  for (const source of sources) {
    lines.push(`- ${source.ok ? "ok" : "xato"} · ${source.source} · ${source.count}${source.error ? ` · ${source.error}` : ""}`);
  }
  lines.push("", "## Saralangan yangiliklar", "");
  for (const story of stories.slice(0, 20)) {
    lines.push(`- [${story.score}] ${story.sourceName}: ${story.title}`);
    lines.push(`  ${story.url}`);
  }
  await writeFile("preview/latest.md", `${lines.join("\n")}\n`);
}

async function main() {
  const dryRun = arg("--dry-run") || !telegramConfigured();
  const mode = modeArg();
  const now = new Date();
  const state = await loadState();
  const collected = await relevantStories(now);
  const ranked = collected.unique.map((story) => ({ ...story, score: scoreStory(story, now) }));
  await writePreview(ranked, collected.sources);
  console.log(
    JSON.stringify(
      {
        mode,
        dryRun,
        llm: llmConfigured(),
        telegram: telegramConfigured(),
        sources: collected.sources,
        candidates: ranked.slice(0, 12).map((story) => ({
          score: story.score,
          source: story.sourceName,
          title: story.title,
          publishedAt: story.publishedAt,
        })),
      },
      null,
      2,
    ),
  );

  if (mode === "collect") return;
  if (!llmConfigured()) {
    console.log("LLM kaliti yo'q: faqat manbalar va saralash ko'rsatildi, post yozilmadi.");
    return;
  }

  const slot = mode === "digest" ? digestDue({ digests: {} }, now) ?? { id: "evening", hour: 21, label: "kechqurun", key: "manual", date: "" } : digestDue(state, now);

  if ((mode === "digest" || mode === "auto") && slot) {
    const count = await runDigest({ dryRun, state, now, stories: collected.unique, slot });
    console.log(`digest: ${count}`);
    if (mode === "digest") return;
  }

  if (mode === "breaking" || mode === "auto") {
    const count = await runBreaking({ dryRun, state, now, stories: collected.unique });
    console.log(`breaking: ${count}`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
