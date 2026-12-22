import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed } from "../src/feeds.js";
import { dedupeStories, isAiRelated, scoreStory, selectBreaking } from "../src/rank.js";

import { digestDue, digestWindowStart, zonedParts } from "../src/schedule.js";
import { escapeHtml, jaccard, normalizeUrl, significantNumbers } from "../src/text.js";
import { formatBreaking, formatDigest } from "../src/format.js";
import { extractArticle } from "../src/article.js";
import { normalizeChatId } from "../src/telegram.js";

test("html escape and url normalize", () => {
  assert.equal(escapeHtml(`<b a="1">&`), "&lt;b a=\"1\"&gt;&amp;");
  assert.equal(normalizeUrl("https://example.com/a/?utm_source=x&id=2#top"), "https://example.com/a/?id=2");
});

test("similar titles count as the same story", () => {
  assert.ok(jaccard("OpenAI launches Voyager for companies", "OpenAI launches Voyager program for companies") > 0.6);
});

test("rss parser reads title, link and date", () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item>
      <title><![CDATA[Introducing OpenAI Voyager]]></title>
      <link>https://openai.com/index/voyager</link>
      <pubDate>Mon, 21 Dec 2026 14:00:00 GMT</pubDate>
      <description><![CDATA[Companies get access to new capabilities.]]></description>
    </item>
  </channel></rss>`;
  const items = parseFeed(xml, { id: "openai", name: "OpenAI", tier: 1 });
  assert.equal(items.length, 1);
  assert.equal(items[0].summary, "Companies get access to new capabilities.");
  assert.equal(items[0].title, "Introducing OpenAI Voyager");
  assert.equal(items[0].url, "https://openai.com/index/voyager");
  assert.equal(items[0].publishedAt, "2026-12-21T14:00:00.000Z");
});

test("hacker news keeps only sourced company stories", () => {
  assert.equal(
    isAiRelated(
      { sourceId: "hn", title: "Ask HN: Where did you move to from Claude Code", url: "https://news.ycombinator.com/item?id=1", points: 700, tier: 3 },
      true,
    ),
    false,
  );
  assert.equal(
    isAiRelated(
      { sourceId: "hn", title: "Anthropic changes Claude Code guardrails", url: "https://example.com/claude", points: 220, tier: 3 },
      true,
    ),
    true,
  );
});

test("general feeds keep only AI stories", () => {
  assert.equal(isAiRelated({ title: "New laptop battery lasts longer", summary: "Hardware review", tier: 2 }, true), false);
  assert.equal(isAiRelated({ title: "Claude model update", summary: "Anthropic ships a release", tier: 2 }, true), true);
});

test("tip lists score below a model release", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const release = scoreStory(
    {
      title: "Introducing Claude Opus 5.6",
      summary: "Anthropic released a new model",
      tier: 1,
      publishedAt: "2026-12-22T10:00:00Z",
    },
    now,
  );
  const tips = scoreStory(
    {
      title: "70 of our most helpful tips and prompts of 2026",
      summary: "A roundup of prompts",
      tier: 1,
      publishedAt: "2026-12-22T10:00:00Z",
    },
    now,
  );
  assert.ok(release > tips);
  assert.ok(release >= 72);
});

test("dedupe prefers the official source", () => {
  const kept = dedupeStories([
    {
      title: "OpenAI launches Voyager for companies",
      url: "https://news.example/voyager",
      tier: 2,
      summary: "short",
    },
    {
      title: "OpenAI launches Voyager for companies today",
      url: "https://openai.com/index/voyager",
      tier: 1,
      summary: "longer official summary about the program",
    },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].tier, 1);
});

test("breaking selection ignores old stories", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const selected = selectBreaking(
    [
      {
        title: "Introducing a new Gemini model",
        summary: "Google released the model",
        tier: 1,
        publishedAt: "2026-12-22T11:00:00Z",
      },
      {
        title: "Introducing an older Gemini model",
        summary: "Google released the model",
        tier: 1,
        publishedAt: "2026-12-20T11:00:00Z",
      },
    ],
    now,
  );
  assert.equal(selected.length, 1);
});

test("short ban term does not match banner", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const banner = scoreStory(
    {
      title: "A banner year for research notes",
      summary: "Notes from the lab",
      tier: 2,
      publishedAt: "2026-12-22T11:30:00Z",
    },
    now,
  );
  const ban = scoreStory(
    {
      title: "Regulator issues a ban on the model",
      summary: "The ban starts now",
      tier: 2,
      publishedAt: "2026-12-22T11:30:00Z",
    },
    now,
  );
  assert.ok(ban > banner);
});

test("digest is due after 08:00 Tashkent and not twice", () => {
  const morning = new Date("2026-12-22T03:10:00Z");
  assert.equal(zonedParts(morning).hour, 8);
  const due = digestDue({ digests: {} }, morning);
  assert.equal(due.id, "morning");
  const again = digestDue({ digests: { [due.key]: { at: morning.toISOString() } } }, morning);
  assert.equal(again, null);
});

test("morning digest window starts at previous 21:00 Tashkent", () => {
  const morning = new Date("2026-12-22T03:10:00Z");
  const start = digestWindowStart({ id: "morning" }, morning);
  assert.equal(start.toISOString(), "2026-12-21T16:00:00.000Z");
});

test("posts stay short and escape source text", () => {
  const text = formatBreaking(
    { title: "OpenAI Voyager", summary: "agent program", sourceName: "OpenAI", url: "https://openai.com/index/voyager" },
    { title: "Voyager <ochildi>", hook: "Dastur ochildi.", detail: "Kompaniyalar sinaydi." },
  );
  assert.match(text, /Voyager &lt;ochildi&gt;/);
  assert.match(text, /Agentlar/);
  assert.match(text, /Ochib o‘qish/);
  assert.doesNotMatch(text, /Nima bo‘ldi/);
  const digest = formatDigest(
    [{ title: "Yangilik", blurb: "Qisqa izoh.", story: { sourceName: "OpenAI", url: "https://openai.com" } }],
    "ertalab",
    "22-dekabr",
  );
  assert.match(digest, /to‘plam/);
  assert.match(digest, /Ochib o‘qish/);
});

test("article extractor keeps description and paragraphs", () => {
  const html = `<html><head><meta property="og:description" content="OpenAI Voyager ochildi va kompaniyalarga yangi imkoniyat beradi."></head>
  <body><p>Short</p><p>OpenAI Voyager is a new program giving companies and researchers access to the next major leaps in AI capabilities.</p></body></html>`;
  const text = extractArticle(html);
  assert.match(text, /Voyager/);
});

test("significant numbers ignore single digits", () => {
  assert.deepEqual([...significantNumbers("3 models and 82.7% on the test")], ["82.7%"]);
});

test("public channel id is the @username form", () => {
  assert.equal(normalizeChatId("@aiyangilik"), "@aiyangilik");
  assert.equal(normalizeChatId("  @aiyangilik "), "@aiyangilik");
  assert.equal(normalizeChatId("aiyangilik"), "");
  assert.equal(normalizeChatId("-1001234567890"), "-1001234567890");
  assert.equal(normalizeChatId(""), "@ai_uzbekiston");
});
