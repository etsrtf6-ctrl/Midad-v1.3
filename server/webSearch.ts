export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export function decodeHtmlEntities(input: string): string {
  return String(input || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

export function stripHtmlTags(input: string): string {
  const decoded = decodeHtmlEntities(decodeHtmlEntities(String(input || "")));
  return decoded
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractCleanSearchQuery(raw: string): string {
  const source = String(raw || "");
  if (
    source.includes("السياق الفعلي الحي للمستخدم الآن:") &&
    source.includes("امسح الويب عن أبرز ما يحدث فعلياً في العالم اليوم")
  ) {
    const dateMatch = source.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const year = dateMatch ? dateMatch[1].slice(0, 4) : String(new Date().getFullYear());
    return `أهم أخبار العالم اليوم ${year} علوم تقنية مجتمع`;
  }

  const cleaned = source
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^(?:ابحث في الويب عن|ابحث عن|search the web for|websearch)\s*[:：-]?\s*/i, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.length > 180 ? cleaned.slice(0, 180).trim() : cleaned;
}

export function buildShortKeywordQuery(query: string): string {
  const stopWords = new Set([
    "ما", "هو", "هي", "هم", "هل", "كم", "أين", "اين", "متى", "كيف", "لماذا", "من", "في", "عن", "على",
    "إلى", "الى", "أم", "ام", "أو", "او", "وكم", "وما", "وهل", "عدد", "التي", "الذي", "الذين",
    "اذكر", "بإيجاز", "بايجاز", "أجب", "اجب", "اكتب", "اشرح", "حدثني", "وضح", "لخص", "ماهو", "ماهي",
    "what", "is", "are", "was", "were", "the", "a", "an", "how", "many", "much", "when", "where", "who",
    "why", "which", "and", "or", "in", "on", "of", "for", "to", "about"
  ]);
  const tokens = query
    .replace(/[؟?!.,،؛:"'()[\]{}]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t.toLowerCase()));
  if (tokens.length === 0) return query.split(/\s+/).slice(0, 5).join(" ");
  return tokens.slice(0, 5).join(" ");
}

export function parseSearxngHtmlResults(html: string): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const articleRegex = /<article\b[^>]*class="[^"]*\bresult\b[^"]*"[^>]*>([\s\S]*?)<\/article>/gi;
  let match: RegExpExecArray | null;
  while ((match = articleRegex.exec(html || "")) !== null && results.length < 12) {
    const block = match[1];
    const headingLinkMatch = block.match(/<h[234][^>]*>[\s\S]*?<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[234]>/i);
    const snippetMatch = block.match(/<p[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    if (headingLinkMatch) {
      const url = decodeHtmlEntities(headingLinkMatch[1].trim());
      const title = stripHtmlTags(headingLinkMatch[2]);
      const snippet = snippetMatch ? stripHtmlTags(snippetMatch[1]) : "";
      if (url && title) {
        results.push({ title, url, snippet });
      }
    }
  }
  return results;
}

export function parseSearxngJsonResults(json: any): WebSearchResult[] {
  const rawList = Array.isArray(json?.results) ? json.results : [];
  const out: WebSearchResult[] = [];
  for (const item of rawList) {
    const url = typeof item?.url === "string" ? item.url.trim() : "";
    const title = stripHtmlTags(String(item?.title || ""));
    const snippet = stripHtmlTags(String(item?.content || item?.snippet || ""));
    if ((url.startsWith("http://") || url.startsWith("https://")) && title) {
      out.push({ title, url, snippet });
    }
    if (out.length >= 12) break;
  }
  return out;
}

export function parseGoogleNewsRssXml(xml: string): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml || "")) !== null && results.length < 10) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const sourceMatch = block.match(/<source[^>]*url="([^"]*)"[^>]*>([\s\S]*?)<\/source>/i);
    const rawUrl = linkMatch ? decodeHtmlEntities(linkMatch[1].trim()) : "";
    const publisherUrl = sourceMatch?.[1] ? decodeHtmlEntities(sourceMatch[1].trim()) : "";
    const publisherName = sourceMatch?.[2] ? stripHtmlTags(sourceMatch[2]) : "";
    const title = titleMatch ? stripHtmlTags(titleMatch[1]) : "";
    const url = rawUrl.startsWith("http") ? rawUrl : publisherUrl;
    if (url && title) {
      results.push({
        title,
        url,
        snippet: publisherName ? `المصدر: ${publisherName}` : "",
      });
    }
  }
  return results;
}

const DEFAULT_SEARXNG_INSTANCES = [
  "https://search.utilibre.org",
  "https://search.pereira.is",
  "https://search.rhscz.eu",
  "https://paulgo.io",
  "https://search.catboy.house",
  "https://search.banke.cloud",
];

let cachedDynamicInstances: { urls: string[]; fetchedAt: number } | null = null;
const instanceCooldowns = new Map<string, number>();
const searchCache = new Map<string, { results: WebSearchResult[]; query: string; cachedAt: number }>();
let rrCursor = 0;

async function getSearxngInstancePool(): Promise<string[]> {
  const now = Date.now();
  if (!cachedDynamicInstances || now - cachedDynamicInstances.fetchedAt >= 30 * 60_000) {
    const merged = new Set<string>(DEFAULT_SEARXNG_INSTANCES);
    try {
      const res = await fetch("https://searx.space/data/instances.json", {
        headers: { "User-Agent": "MidadAlRahman/1.0" },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const data: any = await res.json();
        const dynamic = Object.entries(data?.instances || {})
          .filter(([, meta]: [string, any]) => meta?.network_type === "normal" && Number(meta?.uptime?.uptimeDay || 0) >= 95)
          .sort((a: any, b: any) => Number(b[1]?.uptime?.uptimeDay || 0) - Number(a[1]?.uptime?.uptimeDay || 0))
          .slice(0, 40)
          .map(([u]) => u.replace(/\/$/, ""));
        for (const u of dynamic) merged.add(u);
      }
    } catch {
      // keep defaults
    }
    cachedDynamicInstances = { urls: Array.from(merged), fetchedAt: now };
  }

  return cachedDynamicInstances.urls.filter((u) => (instanceCooldowns.get(u) || 0) <= now);
}

async function querySingleSearxngInstance(baseUrl: string, query: string): Promise<WebSearchResult[]> {
  const hasArabic = /[\u0600-\u06FF]/.test(query);
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/json",
    "Accept-Language": hasArabic ? "ar,en;q=0.9" : "en-US,en;q=0.9,ar;q=0.6",
  };
  try {
    const res = await fetch(
      `${baseUrl}/search?q=${encodeURIComponent(query)}`,
      { headers, signal: AbortSignal.timeout(5500) }
    );
    if (!res.ok) {
      instanceCooldowns.set(baseUrl, Date.now() + 90_000);
      return [];
    }
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const body = await res.text();
    const parsed = ct.includes("application/json")
      ? (() => {
          try {
            return parseSearxngJsonResults(JSON.parse(body));
          } catch {
            return [];
          }
        })()
      : parseSearxngHtmlResults(body);

    if (parsed.length === 0) {
      instanceCooldowns.set(baseUrl, Date.now() + 45_000);
    }
    return parsed;
  } catch {
    instanceCooldowns.set(baseUrl, Date.now() + 90_000);
    return [];
  }
}

async function searchOpenWebPool(query: string): Promise<WebSearchResult[]> {
  const activePool = await getSearxngInstancePool();
  const pool = activePool.length > 0 ? activePool : DEFAULT_SEARXNG_INSTANCES;
  const waveSize = Math.min(4, pool.length);
  const pickWave = (offset: number, size: number) => {
    const out: string[] = [];
    for (let i = 0; i < size && i < pool.length; i++) {
      out.push(pool[(offset + i) % pool.length]);
    }
    return out;
  };

  const start = rrCursor % pool.length;
  rrCursor = (rrCursor + waveSize) % Math.max(1, pool.length);
  const firstWave = pickWave(start, waveSize);
  const batches = await Promise.all(firstWave.map((base) => querySingleSearxngInstance(base, query)));
  let results = batches.flat();

  if (results.length < 4 && pool.length > waveSize) {
    const secondStart = (start + waveSize) % pool.length;
    const secondWave = pickWave(secondStart, Math.min(5, pool.length - waveSize));
    const secondBatches = await Promise.all(secondWave.map((base) => querySingleSearxngInstance(base, query)));
    results = [...results, ...secondBatches.flat()];
  }
  return results;
}

async function searchGoogleNewsRss(query: string): Promise<WebSearchResult[]> {
  try {
    const hasArabic = /[\u0600-\u06FF]/.test(query);
    const hl = hasArabic ? "ar" : "en-US";
    const gl = hasArabic ? "SA" : "US";
    const ceid = hasArabic ? "SA:ar" : "US:en";
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseGoogleNewsRssXml(xml);
  } catch {
    return [];
  }
}

export function dedupeAndRankWebResults(items: WebSearchResult[], limit: number = 8): WebSearchResult[] {
  const seenUrls = new Set<string>();
  const domainCounts = new Map<string, number>();
  const primaryDiverse: WebSearchResult[] = [];
  const overflowSameDomain: WebSearchResult[] = [];

  for (const item of items) {
    const cleanUrl = (item.url || "").trim();
    if (!cleanUrl || seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);

    let host = "";
    try {
      host = new URL(cleanUrl).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      host = "";
    }

    const entry: WebSearchResult = {
      title: (item.title || cleanUrl).trim(),
      url: cleanUrl,
      snippet: (item.snippet || "").trim().slice(0, 340),
    };

    const count = domainCounts.get(host) || 0;
    domainCounts.set(host, count + 1);
    if (count < 2) {
      primaryDiverse.push(entry);
    } else {
      overflowSameDomain.push(entry);
    }
  }

  return [...primaryDiverse, ...overflowSameDomain].slice(0, limit);
}

/**
 * Universal Open-Web Search across ALL websites on the internet via websearch engines
 * (SearXNG open-web cluster + Google News RSS). Zero Wikipedia lock-in.
 */
export async function performOpenWebSearch(rawQuery: string): Promise<{ results: WebSearchResult[]; query: string }> {
  const query = extractCleanSearchQuery(rawQuery);
  if (!query) return { results: [], query: "" };

  const cached = searchCache.get(query);
  if (cached && Date.now() - cached.cachedAt < 120_000) {
    return { results: cached.results, query: cached.query };
  }

  const wantsNews = /أخبار|اليوم|العالم|عاجل|مستجدات|تطورات|news|today|latest|202\d/i.test(query);

  const [openWebRes, newsRes] = await Promise.all([
    searchOpenWebPool(query),
    wantsNews ? searchGoogleNewsRss(query) : Promise.resolve([] as WebSearchResult[]),
  ]);

  let combined: WebSearchResult[] = [...openWebRes, ...newsRes];

  if (combined.length < 3 && !wantsNews) {
    const fallbackNews = await searchGoogleNewsRss(query);
    combined = [...combined, ...fallbackNews];
  }

  if (combined.length < 3) {
    const shortQuery = buildShortKeywordQuery(query);
    if (shortQuery && shortQuery !== query) {
      const [shortPool, shortNews] = await Promise.all([
        searchOpenWebPool(shortQuery),
        searchGoogleNewsRss(shortQuery),
      ]);
      combined = [...combined, ...shortPool, ...shortNews];
    }
  }

  const ranked = dedupeAndRankWebResults(combined, 8);
  if (ranked.length > 0) {
    searchCache.set(query, { results: ranked, query, cachedAt: Date.now() });
    if (searchCache.size > 100) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey) searchCache.delete(oldestKey);
    }
  }

  return {
    results: ranked,
    query,
  };
}
