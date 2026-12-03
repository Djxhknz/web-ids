import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanUsername, getOutfitByUsername, normalizeOutfit, OutfitError } from "@/lib/outfit";

const profileHtml = (profile: unknown) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { profile } } })}</script></html>`;

afterEach(() => vi.unstubAllGlobals());

describe("outfit lib", () => {
  it("validates usernames", () => {
    expect(cleanUsername("@Ali_1")).toBe("Ali_1");
    expect(cleanUsername("bad name")).toBeNull();
    expect(cleanUsername("")).toBeNull();
  });

  it("normalizes items, dedupes and drops junk", () => {
    const items = normalizeOutfit([
      { item_id: "shirt-n_a", active_palette: 3, account_bound: true, name: "Shirt", category: "shirt" },
      { item_id: "shirt-n_a" },
      { item_id: "bad id!" },
      { id: "hair_front-n_b", active_palette: -1 },
      null,
    ]);
    expect(items.map((i) => i.id)).toEqual(["shirt-n_a", "hair_front-n_b"]);
    expect(items[0]!).toMatchObject({ activePalette: 3, accountBound: true, name: "Shirt" });
    expect(items[1]!.activePalette).toBeNull();
  });

  it("fetches profile then web api outfit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("highrise.game/profile/")) return new Response(profileHtml({ user_id: "u123", username: "Ali" }));
        if (url.includes("webapi.highrise.game/users/u123"))
          return new Response(JSON.stringify({ user: { outfit: [{ item_id: "pants-n_x", active_palette: 1 }] } }));
        return new Response("nope", { status: 500 });
      }),
    );
    const res = await getOutfitByUsername("@Ali");
    expect(res).toMatchObject({ username: "Ali", userId: "u123" });
    expect(res.items).toEqual([expect.objectContaining({ id: "pants-n_x", activePalette: 1 })]);
  });

  it("falls back to profile outfit and reports missing users", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/profile/Ghost")) return new Response("", { status: 404 });
        if (url.includes("highrise.game/profile/")) return new Response(profileHtml({ user_id: "u9", outfit: [{ item_id: "hat-n_z" }] }));
        return new Response("", { status: 500 });
      }),
    );
    expect((await getOutfitByUsername("Bob")).items[0]!.id).toBe("hat-n_z");
    await expect(getOutfitByUsername("Ghost")).rejects.toMatchObject({ code: "not_found" });
    await expect(getOutfitByUsername("bad name")).rejects.toBeInstanceOf(OutfitError);
  });
});
