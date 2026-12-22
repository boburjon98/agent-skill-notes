const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/i;

export function assertPublicHttps(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error(`Faqat https manba: ${url}`);
  if (PRIVATE_HOST.test(parsed.hostname)) throw new Error(`Yopiq manzil rad etildi: ${parsed.hostname}`);
  return parsed;
}

export async function fetchText(url, { timeoutMs = 20000, maxBytes = 1_500_000 } = {}) {
  assertPublicHttps(url);
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "user-agent": "ai-kanal/1.0 (+https://github.com/boburjon98/agent-skill-notes)",
          accept: "text/html,application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.8",
        },
      });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      const finalUrl = response.url || url;
      assertPublicHttps(finalUrl);
      const buffer = Buffer.from(await response.arrayBuffer());
      return buffer.subarray(0, maxBytes).toString("utf8");
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}
