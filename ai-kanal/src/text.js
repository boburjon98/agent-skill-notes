const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(value) {
  return String(value ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&([a-z]+);/gi, (full, name) => ENTITIES[name.toLowerCase()] ?? full);
}

export function stripTags(value) {
  const unwrapped = String(value ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return decodeEntities(unwrapped.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith("utm_") || key === "ref" || key === "source") parsed.searchParams.delete(key);
    }
    let href = parsed.toString();
    if (href.endsWith("/")) href = href.slice(0, -1);
    return href;
  } catch {
    return String(url ?? "").trim();
  }
}

export function tokens(value) {
  return new Set(
    stripTags(value)
      .toLowerCase()
      .replace(/[^a-z0-9\u0400-\u04ff\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2),
  );
}

export function jaccard(a, b) {
  const left = tokens(a);
  const right = tokens(b);
  if (left.size === 0 || right.size === 0) return 0;
  let overlap = 0;
  for (const word of left) if (right.has(word)) overlap += 1;
  return overlap / (left.size + right.size - overlap);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function includesAny(text, terms) {
  const hay = ` ${String(text ?? "").toLowerCase()} `;
  return terms.some((term) => {
    if (term.length <= 4 && !term.includes(" ") && !term.includes("-")) {
      return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(term)}(?:[^a-z0-9]|$)`).test(hay);
    }
    return hay.includes(term);
  });
}

export function significantNumbers(text) {
  return new Set(String(text ?? "").match(/\d+(?:[.,]\d+)?%?/g)?.filter((n) => n.replace(/\D/g, "").length >= 2) ?? []);
}
