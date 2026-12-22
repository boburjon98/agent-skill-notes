import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const STATE_PATH = path.resolve("data/state.json");

export async function loadState() {
  try {
    const raw = await readFile(STATE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      posted: parsed.posted ?? {},
      digests: parsed.digests ?? {},
      updatedAt: parsed.updatedAt ?? null,
    };
  } catch {
    return { posted: {}, digests: {}, updatedAt: null };
  }
}

function prune(state, now = Date.now()) {
  const cutoff = now - 14 * 864e5;
  const posted = {};
  for (const [key, value] of Object.entries(state.posted ?? {})) {
    if (!value?.at || Date.parse(value.at) >= cutoff) posted[key] = value;
  }
  const digests = {};
  for (const [key, value] of Object.entries(state.digests ?? {})) {
    if (!value?.at || Date.parse(value.at) >= cutoff) digests[key] = value;
  }
  return { posted, digests };
}

export async function saveState(state) {
  await mkdir(path.dirname(STATE_PATH), { recursive: true });
  const next = { ...prune(state), updatedAt: new Date().toISOString() };
  await writeFile(STATE_PATH, `${JSON.stringify(next, null, 2)}\n`);
  return next;
}

export function storyKey(story) {
  return story.url;
}

export function alreadyPosted(state, story) {
  return Boolean(state.posted[storyKey(story)]);
}

export function markPosted(state, story, kind) {
  state.posted[storyKey(story)] = {
    kind,
    title: story.title,
    source: story.sourceName,
    at: new Date().toISOString(),
  };
}
