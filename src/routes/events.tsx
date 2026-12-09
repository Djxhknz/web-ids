import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteFooter } from "@/components/SiteFooter";
import type { NewsItem, NewsPayload } from "@/lib/hr-news";

const PANEL_URL = "https://vector000.pythonanywhere.com";
const TITLE = "Highrise Events Guide — How Highrise Events Work";
const DESC =
  "Arabic guide to Highrise events — weekly events, tickets, boost, leaderboard, event types and Studio Events — plus the latest official Highrise news.";

export const Route = createFileRoute("/events")({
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

// المعلومات من الدعم الرسمي ومقالات highrise.game/news — راجعها آخر مرة: ديسمبر 2026
const SECTIONS: Section[] = [
  {
    icon: "🎉",
    title: "ما هي الأيفينتات؟",
    body: [
      "الأيفينتات في Highrise تحديات أو مسابقات محدودة الوقت، تكسب منها عناصر حصرية وGold ومكافآت أخرى.",
      "الأيفينت العادي يستمر غالباً من يومين إلى خمسة أيام، أما الألعاب السريعة (Flash) فتستمر من 15 دقيقة إلى ساعة تقريباً. وتُعلن داخل قسم Events في دليل اللعبة.",
    ],
  },
  {
    icon: "📅",
    title: "كيف يعمل الأيفينت الأسبوعي؟",
    body: [
      "تنطلق الأيفينتات الأسبوعية يوم الخميس. في كل أيفينت عناصر جديدة تمنحك Event Boost، ولوحة ترتيب (Leaderboard) تحصل فيها على مكافآت أكبر كلما ارتفع ترتيبك.",
      "تجمع تذاكر (Tickets) لترتفع في الترتيب، وتصرف الطاقة (Energy) أثناء اللعب، وهناك مسار مشاركة (Participation Track) يعطيك مكافآت بمجرد المشاركة.",
    ],
  },
  {
    icon: "🎮",
    title: "أنواع الأيفينتات",
    body: [
      "الأنواع الأصلية: Prank وStyle Challenge وCollect وCasino. ثم أضيفت Flash Events ومهام Season Pass، وعادت Runway في بعض الأسابيع.",
      "هناك أيضاً أيفينتات مباشرة (Live Events) يقدمها الفريق أو ضيوف مثل Bingo Live! وTrivia Live!، وأيفينتات الكرو (Crew).",
    ],
  },
  {
    icon: "🕵️",
    title: "Style Scout",
    body: [
      "ميزة ظهرت في بعض الأيفينتات (مثل Tarnished Hearts وLove Potion): أثناء التصويت تختار اللاعب اللابس أكثر عناصر هذا الأسبوع لتحصل على زيادة في التذاكر. هدفها أن تستلهم أفكار أزياء أثناء اللعب.",
    ],
  },
  {
    icon: "🪟",
    title: "واجهة الأيفينت الجديدة (Event HUD)",
    body: [
      "يعمل الفريق على نافذة واحدة تضم الأيفينتات الحالية والسابقة، مع صورة وقصة قصيرة، وLookbook لأهم عناصر الأزياء، وشرح بسيط للعب، وشريط ثابت يعرض التذاكر والترتيب والـ Boost والطاقة.",
      "التفاصيل نماذج أولية وقد تختلف عند الإطلاق، ولم تُحدد مواعيد.",
    ],
  },
  {
    icon: "🏗️",
    title: "Studio Events",
    body: [
      "هي النسخة المعاد بناؤها من الأيفينتات داخل Highrise Studio، وأول أيفينت منها كان Cozy Club. الهدف تعديلات أسرع وتجارب أكثر أماناً وأداء أفضل، ومستقبلاً أدوات للمبدعين.",
      "حسب الفريق ارتفعت نسبة إكمال اللاعبين المجانيين من 10–14% إلى 26% في Cozy Club. وتوقف الفريق مؤقتاً عن إصدار أيفينتات Studio جديدة لتحسين النظام.",
    ],
  },
  {
    icon: "🔭",
    title: "أفكار قد تظهر لاحقاً",
    body: [
      "الفريق ذكر أفكاراً استكشافية بدون وعود أو مواعيد: Leagues (ترتيب صغير بين حوالي 100 لاعب)، وCrew Wars (تجميع تذاكر الكرو لأسابيع)، وLucky Token Grabs، وألعاب تنسيق أزياء. لا تعتبرها مؤكدة.",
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
        Arabic guide to how Highrise events work, based on the official Highrise support pages and news, plus the
        latest official news (updated automatically).
      </p>

      <section dir="rtl" lang="ar" className="mt-8" aria-labelledby="guide-title">
        <h2 id="guide-title" className="text-2xl font-bold">
          شرح الأيفينتات في Highrise
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          المعلومات من مقالات Highrise الرسمية والدعم، وتتغير الأيفينتات كل أسبوع تقريباً، فراجع الأخبار بالأسفل
          للتفاصيل الحالية. آخر مراجعة للشرح: ديسمبر 2026.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {SECTIONS.map((s) => (
            <article key={s.title} className="rounded-xl border bg-card p-5">
              <h3 className="text-lg font-semibold">
                <span className="ml-2">{s.icon}</span>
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
          <h3 className="text-lg font-semibold">🤖 بوت لغرفتك وقت الأيفينت</h3>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            طابور الدخول، ورسائل الترحيب، والإعلان في الغرفة، وحماية المالك — تقدر تجهزها لغرفتك مجاناً من لوحة
            البوتات.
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
