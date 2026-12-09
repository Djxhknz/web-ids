import raw from "./featured-events.json";

/** Group organizer shown on an event page. */
export type EventGroup = { username: string; note?: string };

export type FeaturedEvent = {
  slug: string;
  title: string;
  tagline?: string;
  image?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  description: string[];
  groups: EventGroup[];
};

const USERNAME_RE = /^[A-Za-z0-9_]{1,30}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Link that opens the player's profile in the Highrise app (to chat / join their group). */
export function highriseProfileUrl(username: string): string {
  return `https://high.rs/user?name=${encodeURIComponent(username)}`;
}

function httpsOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function isoOrNull(value: unknown): string | null {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;
}

/** Defensive normalisation: a typo in the JSON file never breaks the site, it only drops the bad entry. */
export function normalizeEvents(input: unknown): FeaturedEvent[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: FeaturedEvent[] = [];
  for (const e of input) {
    if (!e || typeof e !== "object") continue;
    const r = e as Record<string, unknown>;
    const slug = typeof r["slug"] === "string" ? r["slug"].trim().toLowerCase() : "";
    const title = typeof r["title"] === "string" ? r["title"].trim().slice(0, 120) : "";
    if (!SLUG_RE.test(slug) || !title || seen.has(slug)) continue;
    seen.add(slug);
    const description = Array.isArray(r["description"])
      ? r["description"].filter((p): p is string => typeof p === "string" && p.trim() !== "").map((p) => p.trim().slice(0, 2000))
      : [];
    const groupsSeen = new Set<string>();
    const groups: EventGroup[] = [];
    for (const g of Array.isArray(r["groups"]) ? r["groups"] : []) {
      const gr = g as Record<string, unknown> | null;
      const username = typeof gr?.["username"] === "string" ? gr["username"].trim().replace(/^@/, "") : "";
      if (!USERNAME_RE.test(username) || groupsSeen.has(username.toLowerCase())) continue;
      groupsSeen.add(username.toLowerCase());
      const note = typeof gr?.["note"] === "string" && gr["note"].trim() ? gr["note"].trim().slice(0, 300) : undefined;
      groups.push(note ? { username, note } : { username });
    }
    out.push({
      slug,
      title,
      ...(typeof r["tagline"] === "string" && r["tagline"].trim() ? { tagline: r["tagline"].trim().slice(0, 80) } : {}),
      image: httpsOrNull(r["image"]),
      startsAt: isoOrNull(r["startsAt"]),
      endsAt: isoOrNull(r["endsAt"]),
      description,
      groups,
    });
  }
  return out;
}

export const FEATURED_EVENTS: FeaturedEvent[] = normalizeEvents(raw);

export function getFeaturedEvent(slug: string): FeaturedEvent | undefined {
  return FEATURED_EVENTS.find((e) => e.slug === slug);
}
