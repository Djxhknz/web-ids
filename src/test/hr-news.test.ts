import { afterEach, describe, expect, it, vi } from "vitest";
import { extractNewsLinks, loadNews, metaContent, parseArticle, resetNewsCache, safeHttpsUrl } from "@/lib/hr-news";

const article = (title: string, img: string, date: string, desc = "x") =>
  `<html><head><meta property="og:title" content="${title} • Highrise"/><meta content="${img}" property="og:image"/>` +
  `<meta property="og:description" content="${desc}"/><meta property="article:published_time" content="${date}"/></head></html>`;

afterEach(() => {
  vi.unstubAllGlobals();
  resetNewsCache();
});

describe("hr-news", () => {
  it("reads meta tags in any attribute order and decodes entities", () => {
    const html = article("Tom &amp; Jerry", "https://cdn.example/a.jpg", "2026-02-05T23:24:16.723Z");
    expect(metaContent(html, "og:title")).toBe("Tom & Jerry • Highrise");
    expect(metaContent(html, "og:image")).toBe("https://cdn.example/a.jpg");
  });

  it("parses an article: strips site suffix, caption junk and bad image urls", () => {
    const html = article(
      "Events: An Evolution",
      "https://cdn.example/a.jpg",
      "2026-02-05T23:24:16.723Z",
      "axlcooking 1536×1536 169 KB Our weekly events have been around […]",
    );
    const item = parseArticle(html, 2974)!;
    expect(item).toMatchObject({ id: 2974, title: "Events: An Evolution", image: "https://cdn.example/a.jpg", date: "2026-02-05T23:24:16.723Z" });
    expect(item.summary.startsWith("Our weekly events")).toBe(true);
    expect(parseArticle(article("T", "javascript:alert(1)", "bad-date"), 3000)).toMatchObject({ image: null, date: null });
    expect(parseArticle("<html></html>", 1)).toBeNull();
    expect(safeHttpsUrl("http://x.com/a.png")).toBeNull();
  });

  it("extracts and dedupes news links, preferring slugs and newest first", () => {
    const html = `<a href="/news/2974">a</a><a href="/news/events-an-evolution-2974">b</a>
      <a href="/news/highrise-weekly-digest-cherry-bomb-2026-09-17-3088">c</a><a href="/news/42">no</a>
      <script>{"url":"/news/weekly-digest-3017"}</script>`;
    expect(extractNewsLinks(html)).toEqual([
      { id: 3088, path: "highrise-weekly-digest-cherry-bomb-2026-09-17-3088" },
      { id: 3017, path: "weekly-digest-3017" },
      { id: 2974, path: "events-an-evolution-2974" },
    ]);
  });

  it("loads event articles + latest news, tolerating failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/news")) return new Response(`<a href="/news/weekly-digest-3017">x</a><a href="/news/weekly-digest-3088-3088">y</a><a href="/news/events-an-evolution-2974">z</a>`);
        if (url.includes("2974")) return new Response(article("Events", "https://cdn/e.jpg", "2026-02-05T00:00:00Z"));
        if (url.includes("3017")) return new Response(article("Digest A", "https://cdn/a.jpg", "2026-05-01T00:00:00Z"));
        if (url.includes("3088")) return new Response(article("Digest B", "https://cdn/b.jpg", "2026-09-17T00:00:00Z"));
        return new Response("", { status: 500 }); // other event ids fail
      }),
    );
    const news = await loadNews();
    expect(news.events.map((e) => e.title)).toEqual(["Events"]);
    expect(news.latest.map((e) => e.title)).toEqual(["Digest B", "Digest A"]);
  });

  it("returns empty lists (no throw) when highrise.game is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const news = await loadNews();
    expect(news.events).toEqual([]);
    expect(news.latest).toEqual([]);
  });
});
