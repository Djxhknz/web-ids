import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteFooter } from "@/components/SiteFooter";
import type { NewsItem, NewsPayload } from "@/lib/hr-news";
import { FEATURED_EVENTS } from "@/lib/featured-events";

const PANEL_URL = "https://vector000.pythonanywhere.com";
const TITLE = "Highrise Events Guide — How Highrise Events Work";
const DESC =
  "Guide to Highrise events — weekly events, tickets, boost, leaderboard, event types and Studio Events — featured events with community groups, plus the latest official Highrise news.";

export const Route = createFileRoute("/events/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Events,
});

type Section = { icon: string; title: string; body: string[] };

// Facts come from official Highrise support pages and highrise.game/news — last reviewed: Dec 2026
const SECTIONS: Section[] = [
  {
    icon: "🎉",
    title: "What are events?",
    body: [
      "Highrise events are time-limited competitions or challenges where you can earn exclusive items, Gold and other rewards.",
      "Regular events usually run 2 to 5 days. Mini-games and flash events last about 15 minutes to an hour. They are announced in the Events section of the in-game directory.",
    ],
  },
  {
    icon: "📅",
    title: "How weekly events work",
    body: [
      "Weekly events launch on Thursdays. Each event brings new items that give Event Boost, plus a leaderboard where higher ranks earn bigger rewards.",
      "You collect Tickets to climb the leaderboard, spend Energy while playing, and a Participation Track gives rewards just for taking part.",
    ],
  },
  {
    icon: "🎮",
    title: "Event types",
    body: [
      "The original types are Prank, Style Challenge, Collect and Casino. Flash Events and Season Pass quests were added later, and Runway returns in some weeks.",
      "There are also Live Events hosted by staff or guests (such as Bingo Live! and Trivia Live!) and Crew events.",
    ],
  },
  {
    icon: "🕵️",
    title: "Style Scout",
    body: [
      "A bonus used in some events (for example Tarnished Hearts and Love Potion): while voting you pick the model wearing the most of the week's event items to earn a ticket boost. It is meant to give you outfit ideas while you play.",
    ],
  },
  {
    icon: "🪟",
    title: "The new Event HUD",
    body: [
      "Highrise is working on one pop-up that holds current and past events, with key art and a short story, a lookbook of standout fashion rewards, a simple how-to-play, and a pinned bar showing tickets, rank, boost and energy.",
      "These are prototypes — final designs may differ and no dates were given.",
    ],
  },
  {
    icon: "🏗️",
    title: "Studio Events",
    body: [
      "Studio Events are the rebuilt version of Highrise events, made in Highrise Studio. The first one was Cozy Club. The goal is faster changes, safer experiments, better performance and, eventually, creator tools.",
      "According to the team, free-to-play completion in Cozy Club rose from about 10–14% to 26%. The team paused new Studio Events to polish the system.",
    ],
  },
  {
    icon: "🔭",
    title: "Ideas that may come later",
    body: [
      "The team has mentioned exploratory ideas with no promises or dates: Leagues (a mini leaderboard of about 100 players), Crew Wars (crews stacking tickets over weeks), Lucky Token Grabs and styling mini-games. Don't treat them as confirmed.",
    ],
  },
];

async function fetchNews(): Promise<NewsPayload> {
  const res = await fetch("/api/news");
  if (!res.ok) throw new Error(`news ${res.status}`);
  return res.json();
}

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary"
    >
      <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
        {item.image ? (
          <img
            src={item.image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl">📰</div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold leading-snug">{item.title}</h3>
        {item.summary && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{item.summary}</p>}
        <div className="mt-auto flex items-center justify-between pt-3 text-xs text-muted-foreground">
          <span>{formatDate(item.date)}</span>
          <span className="font-medium text-primary">Read on highrise.game ↗</span>
        </div>
      </div>
    </a>
  );
}

function NewsGrid({ items }: { items: NewsItem[] }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((n) => (
        <NewsCard key={n.id} item={n} />
      ))}
    </div>
  );
}

function Events() {
  const { data, isLoading } = useQuery({
    queryKey: ["hr-news"],
    queryFn: fetchNews,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  const events = data?.events ?? [];
  const latest = data?.latest ?? [];

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/" className="text-sm text-muted-foreground hover:underline">
        ← Back to home
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Highrise Events Guide</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        How Highrise events work, the biggest events right now with community groups you can join, and the latest official
        news (updated automatically).
      </p>

      {FEATURED_EVENTS.length > 0 && (
        <section className="mt-8" aria-labelledby="featured-title">
          <h2 id="featured-title" className="text-2xl font-bold">
            Featured events
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {FEATURED_EVENTS.map((e) => (
              <Link
                key={e.slug}
                to="/events/$slug"
                params={{ slug: e.slug }}
                className="group overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary hover:bg-accent"
              >
                {e.image && (
                  <img src={e.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="p-5">
                  {e.tagline && <p className="text-xs font-medium tracking-wide text-primary">{e.tagline.toUpperCase()}</p>}
                  <h3 className="mt-1 text-xl font-semibold">{e.title}</h3>
                  {e.description[0] && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{e.description[0]}</p>}
                  <p className="mt-3 text-sm text-muted-foreground">
                    {e.groups.length > 0 ? `${e.groups.length} community group${e.groups.length === 1 ? "" : "s"} · ` : ""}
                    <span className="font-medium text-primary">Open event →</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-12" aria-labelledby="guide-title">
        <h2 id="guide-title" className="text-2xl font-bold">
          How Highrise events work
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Based on official Highrise support pages and news. Events change almost every week, so check the news below for
          current details. Last reviewed: December 2026.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {SECTIONS.map((s) => (
            <article key={s.title} className="rounded-xl border bg-card p-5">
              <h3 className="text-lg font-semibold">
                <span className="mr-2">{s.icon}</span>
                {s.title}
              </h3>
              {s.body.map((p) => (
                <p key={p} className="mt-2 text-sm leading-7 text-muted-foreground">
                  {p}
                </p>
              ))}
            </article>
          ))}
        </div>
        <a
          href={PANEL_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-5 block rounded-xl border bg-card p-5 transition-colors hover:border-primary"
        >
          <h3 className="text-lg font-semibold">🤖 A bot for your room during events</h3>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            Entry queue, welcome messages, room announcements and owner protection — set them up for free from the bots panel.
          </p>
        </a>
      </section>

      <section className="mt-12" aria-labelledby="event-news">
        <h2 id="event-news" className="text-2xl font-bold">
          Event articles from Highrise
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Official dev diaries about how events work and where they are going.</p>
        {isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
        ) : events.length ? (
          <NewsGrid items={events} />
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            Couldn't load the articles right now.{" "}
            <a className="text-primary hover:underline" href="https://highrise.game/news" target="_blank" rel="noreferrer noopener">
              Open highrise.game/news
            </a>
          </p>
        )}
      </section>

      {latest.length > 0 && (
        <section className="mt-12" aria-labelledby="latest-news">
          <h2 id="latest-news" className="text-2xl font-bold">
            Latest Highrise news
          </h2>
          <NewsGrid items={latest} />
        </section>
      )}

      <p className="mt-10 text-xs text-muted-foreground">
        Not affiliated with Highrise or Pocket Worlds. Article titles, images and links belong to their owners and open on highrise.game.
      </p>
      <SiteFooter />
    </main>
  );
}
