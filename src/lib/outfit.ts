/**
 * جلب زي لاعب Highrise بالاسم وإرجاع معرفات القطع (للبوتات: أمر copy).
 * الخطوات: الاسم → user_id (من صفحة البروفايل) → الويب API الرسمي GET /users/{id} → outfit.
 */

export type OutfitItem = {
  id: string;
  activePalette: number | null;
  accountBound: boolean;
  name: string | null;
  category: string | null;
};

export type OutfitResult = {
  username: string;
  userId: string;
  items: OutfitItem[];
};

export class OutfitError extends Error {
  constructor(
    public code: "bad_username" | "not_found" | "no_outfit" | "upstream",
    message: string,
  ) {
    super(message);
  }
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export function cleanUsername(input: string): string | null {
  const clean = String(input ?? "").trim().replace(/^@/, "");
  return /^[A-Za-z0-9_]{1,40}$/.test(clean) ? clean : null;
}

/** يحوّل عناصر outfit الخام (من الويب API أو من بيانات صفحة البروفايل) إلى شكل موحّد. */
export function normalizeOutfit(raw: unknown): OutfitItem[] {
  if (!Array.isArray(raw)) return [];
  const out: OutfitItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw as any[]) {
    const id = String(entry?.item_id ?? entry?.id ?? "").trim();
    if (!id || seen.has(id) || !/^[A-Za-z0-9_\-.]{1,80}$/.test(id)) continue;
    seen.add(id);
    const palette = entry?.active_palette;
    out.push({
      id,
      activePalette: typeof palette === "number" && palette >= 0 ? palette : null,
      accountBound: Boolean(entry?.account_bound),
      name: typeof entry?.name === "string" && entry.name ? entry.name : null,
      category: typeof entry?.category === "string" && entry.category ? entry.category : null,
    });
  }
  return out;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = 9000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function getOutfitByUsername(input: string): Promise<OutfitResult> {
  const username = cleanUsername(input);
  if (!username) throw new OutfitError("bad_username", "Invalid username");

  // 1) صفحة البروفايل → user_id (وأحياناً الزي نفسه)
  const page = await fetchJson(`https://highrise.game/profile/${encodeURIComponent(username)}`, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
  }).catch(() => null);
  if (!page) throw new OutfitError("upstream", "Highrise profile unreachable");
  if (page.status === 404) throw new OutfitError("not_found", "User not found");
  if (!page.ok) throw new OutfitError("upstream", `Highrise returned status ${page.status}`);

  const html = await page.text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/);
  if (!match?.[1]) throw new OutfitError("upstream", "Unable to parse profile data");
  let profile: any;
  try {
    profile = JSON.parse(match[1])?.props?.pageProps?.profile;
  } catch {
    throw new OutfitError("upstream", "Unable to parse profile data");
  }
  if (!profile?.user_id) throw new OutfitError("not_found", "User not found");
  const userId = String(profile.user_id);

  // 2) الويب API الرسمي: GET /users/{id} → outfit
  let items: OutfitItem[] = [];
  const api = await fetchJson(`https://webapi.highrise.game/users/${encodeURIComponent(userId)}`, {
    headers: { "User-Agent": UA, Accept: "application/json" },
  }).catch(() => null);
  if (api?.ok) {
    const json: any = await api.json().catch(() => null);
    items = normalizeOutfit(json?.user?.outfit ?? json?.outfit);
  }
  // 3) احتياطي: لو بيانات البروفايل نفسها فيها outfit
  if (!items.length) items = normalizeOutfit(profile.outfit);
  if (!items.length) throw new OutfitError("no_outfit", "No outfit data available for this user");

  return { username: String(profile.username || username), userId, items };
}
