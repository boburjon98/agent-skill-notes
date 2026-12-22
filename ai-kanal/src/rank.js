import { AI_TERMS, BREAKING_TERMS, LOW_VALUE_TERMS } from "./config.js";
import { includesAny, jaccard, normalizeUrl } from "./text.js";

export function isAiRelated(story, sourceFilterAi) {
  if (story.sourceId === "hn") {
    if (/^(ask|show|tell) hn:/i.test(story.title)) return false;
    if (story.url.includes("news.ycombinator.com")) return false;
    if ((story.points ?? 0) < 150) return false;
    return includesAny(story.title, COMPANY_TERMS);
  }
  if (!sourceFilterAi && story.tier <= 2) return true;
  const text = `${story.title} ${story.summary}`;
  return includesAny(text, AI_TERMS) || /\bAI\b/.test(`${story.title} ${story.summary}`);
}

export function hoursSince(iso, now = new Date()) {
  if (!iso) return 999;
  return (now.getTime() - Date.parse(iso)) / 36e5;
}

export function scoreStory(story, now = new Date()) {
  const text = `${story.title} ${story.summary}`;
  let score = story.tier === 1 ? 42 : story.tier === 2 ? 28 : 12;
  const age = hoursSince(story.publishedAt, now);
  if (age <= 2) score += 28;
  else if (age <= 6) score += 20;
  else if (age <= 14) score += 12;
  else if (age <= 36) score += 4;
  else score -= 20;
  if (includesAny(text, BREAKING_TERMS)) score += 16;
  if (includesAny(text, LOW_VALUE_TERMS)) score -= 30;
  if (story.tier === 3) {
    if ((story.points ?? 0) < 80) score -= 40;
    else score += Math.min(20, Math.floor((story.points ?? 0) / 20));
  }
  if (!story.publishedAt) score -= 8;
  return score;
}

export function dedupeStories(stories) {
  const kept = [];
  for (const story of stories) {
    const url = normalizeUrl(story.url);
    const duplicate = kept.find(
      (item) => normalizeUrl(item.url) === url || jaccard(item.title, story.title) >= 0.62,
    );
    if (!duplicate) {
      kept.push(story);
      continue;
    }
    if (story.tier < duplicate.tier || (story.tier === duplicate.tier && (story.summary?.length ?? 0) > (duplicate.summary?.length ?? 0))) {
      kept[kept.indexOf(duplicate)] = story;
    }
  }
  return kept;
}

const ANNOUNCEMENT_TERMS = ["introduc", "launch", "releas", "unveil", "now available", "open-sourc", "open sourc"];
const COMPANY_TERMS = ["openai", "anthropic", "google", "deepmind", "meta", "nvidia", "microsoft", "apple", "amazon", "deepseek", "claude", "gemini", "chatgpt"];

export function selectBreaking(stories, now = new Date()) {
  return stories
    .filter((story) => {
      const age = hoursSince(story.publishedAt, now);
      const text = `${story.title} ${story.summary}`;
      if (includesAny(text, LOW_VALUE_TERMS)) return false;
      if (story.tier === 1 && age <= 24 && includesAny(story.title, ANNOUNCEMENT_TERMS) && scoreStory(story, now) >= 58) {
        return true;
      }
      if (story.tier === 2 && age <= 3 && scoreStory(story, now) >= 54 && includesAny(story.title, COMPANY_TERMS)) {
        return true;
      }
      return age <= 8 && scoreStory(story, now) >= 68;
    })
    .sort((a, b) => scoreStory(b, now) - scoreStory(a, now));
}

export function selectDigest(stories, windowStart, now = new Date()) {
  const start = windowStart.getTime();
  return stories
    .filter((story) => {
      const published = story.publishedAt ? Date.parse(story.publishedAt) : now.getTime();
      return published >= start && published <= now.getTime() + 60_000;
    })
    .filter((story) => scoreStory(story, now) >= 36)
    .sort((a, b) => scoreStory(b, now) - scoreStory(a, now))
    .slice(0, 8);
}
