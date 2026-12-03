import { createFileRoute } from "@tanstack/react-router";
import { getOutfitByUsername, OutfitError } from "@/lib/outfit";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json; charset=utf-8",
} as const;

/**
 * GET /api/outfit?user=NAME  →  { username, user_id, items: [{ id, active_palette, account_bound, name, category }] }
 * يستعمله بوت Botsys لنسخ زي لاعب بمجرد إرسال اسمه.
 */
export const Route = createFileRoute("/api/outfit")({
  server: {
    handlers: {
      OPTIONS: async () =>
        new Response(null, {
          status: 204,
          headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" },
        }),
      GET: async ({ request }: { request: Request }) => {
        const user = new URL(request.url).searchParams.get("user") ?? "";
        try {
          const result = await getOutfitByUsername(user);
          return new Response(
            JSON.stringify({
              ok: true,
              username: result.username,
              user_id: result.userId,
              items: result.items.map((i) => ({
                id: i.id,
                active_palette: i.activePalette,
                account_bound: i.accountBound,
                name: i.name,
                category: i.category,
              })),
            }),
            { status: 200, headers: { ...CORS, "Cache-Control": "public, s-maxage=60, max-age=30" } },
          );
        } catch (e) {
          const err = e instanceof OutfitError ? e : new OutfitError("upstream", "Unexpected error");
          const status = err.code === "bad_username" ? 400 : err.code === "upstream" ? 502 : 404;
          return new Response(JSON.stringify({ ok: false, error: err.code, message: err.message }), {
            status,
            headers: { ...CORS, "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
