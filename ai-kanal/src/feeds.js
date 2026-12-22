import { RSS_SOURCES } from "./config.js";
import { fetchText } from "./http.js";
import { normalizeUrl, stripTags } from "./text.js";

function tag(block, name) {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return match ? match[1].trim() : "";
}

function linkFrom(block) {
  const alternate = block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i);
  if (alternate) return alternate[1];
  const href = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
  if (href) return href[1];
  const plain = tag(block, "link");
  if (plain) return stripTags(plain);
  const guid = tag(block, "guid");
  if (/^https?:\/\//i.test(guid)) return guid;
  return "";
}

function dateFrom(block) {
  const raw = tag(block, "pubDate") || tag(block, "published") || tag(block, "updated") || tag(block, "dc:date");
  const time = Date.parse(stripTags(raw));
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function parseFeed(xml, source) {
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  const items = [];
  for (const block of blocks) {
    const title = stripTags(tag(block, "title"));
    const url = normalizeUrl(linkFrom(block));
    if (!title || !url.startsWith("https://")) continue;
    const summary = stripTags(tag(block, "description") || tag(block, "summary") || tag(block, "content"));
    const pointsMatch = summary.match(/Points:\s*(\d+)/i);
    items.push({
      id: `${source.id}:${url}`,
      sourceId: source.id,
      sourceName: source.name,
      tier: source.tier,
      title,
      url,
      summary: summary.slice(0, 1200),
      publishedAt: dateFrom(block),
      points: pointsMatch ? Number(pointsMatch[1]) : null,
    });
  }
  return items;
}

function recentOnly(items) {
  const cutoff = Date.now() - 10 * 864e5;
  return items.filter((item) => !item.publishedAt || Date.parse(item.publishedAt) >= cutoff).slice(0, 40);
}

export async function fetchRssSource(source) {
  const xml = await fetchText(source.url);
  return recentOnly(parseFeed(xml, source));
}

export async function fetchAnthropic() {
  const html = await fetchText("https://www.anthropic.com/news");
  const items = [];
  const featured = html.match(
    /W1FydW_topBarDate[^>]*>([^<]+)<[\s\S]*?href="([^"]+)"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/i,
  );
  if (featured) {
    const url = normalizeUrl(new URL(featured[2], "https://www.anthropic.com").toString());
    items.push({
      id: `anthropic:${url}`,
      sourceId: "anthropic",
      sourceName: "Anthropic",
      tier: 1,
      title: stripTags(featured[3]),
      url,
      summary: stripTags(featured[4]).slice(0, 1200),
      publishedAt: parseLooseDate(featured[1]),
      points: null,
    });
  }
  const tile = /<time>([^<]+)<\/time>[\s\S]*?<a class="W1FydW_tileLink" href="([^"]+)"[^>]*>\s*<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  for (const match of html.matchAll(tile)) {
    const url = normalizeUrl(new URL(match[2], "https://www.anthropic.com").toString());
    if (items.some((item) => item.url === url)) continue;
    items.push({
      id: `anthropic:${url}`,
      sourceId: "anthropic",
      sourceName: "Anthropic",
      tier: 1,
      title: stripTags(match[3]),
      url,
      summary: stripTags(match[4]).slice(0, 1200),
      publishedAt: parseLooseDate(match[1]),
      points: null,
    });
  }
  return items;
}

function parseLooseDate(value) {
  const time = Date.parse(`${stripTags(value)} UTC`);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export async function collectStories() {
  const jobs = [
    fetchAnthropic().then(
      (items) => ({ ok: true, source: "Anthropic", items }),
      (error) => ({ ok: false, source: "Anthropic", error: String(error.message || error), items: [] }),
    ),
    ...RSS_SOURCES.map((source) =>
      fetchRssSource(source).then(
        (items) => ({ ok: true, source: source.name, items }),
        (error) => ({ ok: false, source: source.name, error: String(error.message || error), items: [] }),
      ),
    ),
  ];
  const results = await Promise.all(jobs);
  return {
    stories: results.flatMap((result) => result.items),
    sources: results.map(({ ok, source, error, items }) => ({ ok, source, error, count: items.length })),
  };
}
