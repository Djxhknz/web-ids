/**
 * يجلب أخبار Highrise الرسمية (highrise.game/news) تلقائياً: العنوان والصورة والتاريخ ورابط المقال فقط.
 * لا يوجد API رسمي للأخبار، لذلك نقرأ صفحة القائمة ثم الوسوم (og:*) لكل مقال. أي فشل يُرجع قوائم فارغة
 * ولا يكسر الصفحة.
 */
const BASE = "https://highrise.game";

/** مقالات الأيفينتات الأساسية (تظهر دائماً في قسم الأيفينتات). */
export const EVENT_ARTICLE_IDS = [2974, 2980, 2981, 2942] as const;

export type NewsItem = {
  id: number;
  title: string;
  url: string;
  image: string | null;
  summary: string;
  date: string | null; // ISO
};

export type NewsPayload = { events: NewsItem[]; latest: NewsItem[]; fetchedAt: string };

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)));

export function metaContent(html: string, key: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const k = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (k?.toLowerCase() !== key.toLowerCase()) continue;
    const c = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const v = c?.[1] ?? c?.[2];
    if (v != null) return decodeEntities(v).trim();
  }
  return null;
}

export function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function cleanSummary(raw: string | null): string {
  if (!raw) return "";
  // الوصف يبدأ أحياناً باسم الصورة وحجمها: "axlcooking 1536×1536 169 KB Our weekly..."
  const s = raw.replace(/^\S+\s+\d+\s*[×x]\s*\d+\s+[\d.]+\s*[KMG]?B\s+/i, "").replace(/\s*\[…\]\s*$|\s*…\s*$/g, "…");
  return s.slice(0, 220);
}

export function parseArticle(html: string, id: number, url?: string): NewsItem | null {
  const rawTitle = metaContent(html, "og:title") ?? /<title>([^<]*)<\/title>/i.exec(html)?.[1];
  if (!rawTitle) return null;
  const title = decodeEntities(rawTitle).replace(/\s*[•|·-]\s*Highrise\s*$/i, "").trim();
  if (!title) return null;
  const published = metaContent(html, "article:published_time");
  const date = published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : null;
  return {
    id,
    title: title.slice(0, 160),
    url: url ?? `${BASE}/news/${id}`,
    image: safeHttpsUrl(metaContent(html, "og:image")),
    summary: cleanSummary(metaContent(html, "og:description") ?? metaContent(html, "description")),
    date,
  };
}

/** يستخرج روابط المقالات من صفحة القائمة (من الروابط أو من بيانات Next.js المضمّنة). */
export function extractNewsLinks(html: string): { id: number; path: string }[] {
  const found = new Map<number, string>();
  const re = /\/news\/((?:[a-z0-9][a-z0-9-]*?-)?(\d{4,6}))(?![\w-])/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const id = Number(m[2]);
    if (id < 2000) continue;
    const path = m[1]!;
    // نفضّل الرابط الذي فيه slug
    if (!found.has(id) || (found.get(id) === String(id) && path !== String(id))) found.set(id, path);
  }
  return [...found.entries()].map(([id, path]) => ({ id, path })).sort((a, b) => b.id - a.id);
}

async function fetchText(url: string, timeoutMs = 8000): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; HighriseIDsBot/1.0)", Accept: "text/html" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`news request failed (${res.status})`);
  return res.text();
}

async function fetchArticle(id: number, path?: string): Promise<NewsItem | null> {
  try {
    const url = `${BASE}/news/${path ?? id}`;
    return parseArticle(await fetchText(url), id, url);
  } catch {
    return null;
  }
}

export async function loadNews(latestCount = 9): Promise<NewsPayload> {
  let links: { id: number; path: string }[] = [];
  try {
    links = extractNewsLinks(await fetchText(`${BASE}/news`)).slice(0, latestCount + EVENT_ARTICLE_IDS.length);
  } catch {
    links = [];
  }
  const eventIds = new Set<number>(EVENT_ARTICLE_IDS);
  const latestLinks = links.filter((l) => !eventIds.has(l.id)).slice(0, latestCount);
  const [events, latest] = await Promise.all([
    Promise.all(EVENT_ARTICLE_IDS.map((id) => fetchArticle(id, links.find((l) => l.id === id)?.path))),
    Promise.all(latestLinks.map((l) => fetchArticle(l.id, l.path))),
  ]);
  const byDateDesc = (a: NewsItem, b: NewsItem) => (b.date ?? "").localeCompare(a.date ?? "") || b.id - a.id;
  return {
    events: events.filter((x): x is NewsItem => !!x),
    latest: latest.filter((x): x is NewsItem => !!x).sort(byDateDesc),
    fetchedAt: new Date().toISOString(),
  };
}

// ── كاش في الذاكرة (ساعة)، ونعيد آخر نتيجة سليمة لو فشل التحديث ──
const TTL_MS = 60 * 60 * 1000;
let cache: { at: number; data: NewsPayload } | null = null;
let inflight: Promise<NewsPayload> | null = null;

export async function getNews(): Promise<NewsPayload> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  inflight ??= loadNews()
    .then((data) => {
      if (data.events.length || data.latest.length) cache = { at: Date.now(), data };
      return data.events.length || data.latest.length ? data : (cache?.data ?? data);
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function resetNewsCache() {
  cache = null;
  inflight = null;
}
