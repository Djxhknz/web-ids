import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { getFeaturedEvent, highriseProfileUrl } from "@/lib/featured-events";

export const Route = createFileRoute("/events/$slug")({
  loader: ({ params }) => {
    const event = getFeaturedEvent(params.slug);
    if (!event) throw notFound();
    return event;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — Highrise Event Guide` : "Highrise Event";
    const desc = loaderData?.description[0] ?? "Highrise event guide with community group organizers.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        ...(loaderData?.image ? [{ property: "og:image", content: loaderData.image }] : []),
        { name: "twitter:card", content: loaderData?.image ? "summary_large_image" : "summary" },
      ],
    };
  },
  component: EventPage,
});

const fmt = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : null;

function EventPage() {
  const event = Route.useLoaderData();
  const start = fmt(event.startsAt);
  const end = fmt(event.endsAt);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link to="/events" className="text-sm text-muted-foreground hover:underline">
        ← All events
      </Link>
      {event.image && (
        <img
          src={event.image}
          alt=""
          referrerPolicy="no-referrer"
          className="mt-4 aspect-[16/9] w-full rounded-xl border object-cover"
        />
      )}
      {event.tagline && <p className="mt-6 text-sm font-medium tracking-wide text-primary">{event.tagline.toUpperCase()}</p>}
      <h1 className="mt-1 text-3xl font-bold">{event.title}</h1>
      {(start || end) && (
        <p className="mt-2 text-sm text-muted-foreground">
          {start && end ? `${start} → ${end}` : start ? `Starts ${start}` : `Ends ${end}`}
        </p>
      )}
      <div className="mt-5 space-y-3">
        {event.description.map((p) => (
          <p key={p} className="leading-7 text-muted-foreground">
            {p}
          </p>
        ))}
      </div>

      <section className="mt-10" aria-labelledby="groups-title">
        <h2 id="groups-title" className="text-xl font-semibold">
          Community groups
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Players team up during big events. Open a profile in Highrise to chat with the organizer and ask to join their
          group.
        </p>
        {event.groups.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No group organizers listed yet.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {event.groups.map((g) => (
              <li key={g.username} className="flex flex-col rounded-xl border bg-card p-4">
                <span className="font-semibold">@{g.username}</span>
                {g.note && <span className="mt-1 text-sm text-muted-foreground">{g.note}</span>}
                <a
                  href={highriseProfileUrl(g.username)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-3 inline-flex items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Open in Highrise ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-10 text-xs text-muted-foreground">
        Not affiliated with Highrise or Pocket Worlds. Groups are run by players — only share what you are comfortable with.
      </p>
      <SiteFooter />
    </main>
  );
}
