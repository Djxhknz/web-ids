import { describe, expect, it } from "vitest";
import { FEATURED_EVENTS, getFeaturedEvent, highriseProfileUrl, normalizeEvents } from "@/lib/featured-events";

describe("featured events", () => {
  it("builds the profile deep link", () => {
    expect(highriseProfileUrl("VECTOR000")).toBe("https://high.rs/user?name=VECTOR000");
    expect(highriseProfileUrl("a b&c")).toBe("https://high.rs/user?name=a%20b%26c");
  });

  it("bundled data is valid and Let It Snow exists", () => {
    expect(getFeaturedEvent("let-it-snow")?.title).toBe("Let It Snow");
    expect(FEATURED_EVENTS.every((e) => e.groups.every((g) => /^[A-Za-z0-9_]+$/.test(g.username)))).toBe(true);
  });

  it("drops bad entries instead of breaking", () => {
    const out = normalizeEvents([
      { slug: "ok-event", title: "OK", description: ["a", "", 5], groups: [{ username: "@Ali_1", note: "n" }, { username: "bad name" }, { username: "ali_1" }], image: "http://x/a.png", startsAt: "nope" },
      { slug: "Bad Slug", title: "x" },
      { slug: "ok-event", title: "dup" },
      { slug: "no-title" },
      null,
      "str",
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ slug: "ok-event", description: ["a"], image: null, startsAt: null, groups: [{ username: "Ali_1", note: "n" }] });
    expect(normalizeEvents("nope")).toEqual([]);
  });
});
