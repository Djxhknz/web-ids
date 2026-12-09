import { createFileRoute } from "@tanstack/react-router";
import { getNews } from "@/lib/hr-news";

/** GET /api/news → { events: NewsItem[], latest: NewsItem[], fetchedAt } — عناوين وصور أخبار Highrise (كاش ساعة). */
export const Route = createFileRoute("/api/news")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const data = await getNews();
          return new Response(JSON.stringify({ ok: true, ...data }), {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, s-maxage=3600, max-age=600, stale-while-revalidate=86400",
            },
          });
        } catch {
          return new Response(JSON.stringify({ ok: false, events: [], latest: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, s-maxage=60" },
          });
        }
      },
    },
  },
});
