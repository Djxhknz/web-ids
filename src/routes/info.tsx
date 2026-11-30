import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Copy, Check, ExternalLink, Shield, User, Loader2 } from "lucide-react";

export type OutfitItem = {
  itemId: string;
  name: string;
  rarity: string;
  category?: string | null;
};

export type HighriseUserProfile = {
  userId: string;
  username: string;
  bio: string;
  joinedAt: string | null;
  numFollowers: number;
  numFollowing: number;
  numFriends: number;
  crew: { id: string; name: string } | null;
  avatarUrl: string | null;
  iconUrl: string | null;
  outfit: OutfitItem[];
};

export const fetchHighriseProfile = createServerFn({ method: "GET" })
  .validator((username: string) => username)
  .handler(async ({ data: username }): Promise<HighriseUserProfile | null> => {
    const cleanUsername = username.trim().replace(/^@/, "");
    if (!cleanUsername) return null;

    try {
      const res = await fetch(
        `https://highrise.game/profile/${encodeURIComponent(cleanUsername)}`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
        }
      );

      if (res.status === 404) return null;
      if (!res.ok) {
        throw new Error(`Highrise returned status ${res.status}`);
      }

      const html = await res.text();
      const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/);
      if (!match) {
        throw new Error("Unable to parse profile data from page");
      }

      const nextData = JSON.parse(match[1]);
      const profile = nextData?.props?.pageProps?.profile;
      if (!profile) return null;

      const outfit: OutfitItem[] = Array.isArray(profile.outfit)
        ? profile.outfit.map((item: any) => ({
            itemId: item.item_id || "",
            name: item.name || item.item_id || "Unknown item",
            rarity: item.rarity || "common",
            category: item.category || null,
          }))
        : [];

      return {
        userId: profile.user_id,
        username: profile.username,
        bio: profile.bio || "",
        joinedAt: profile.joined_at || null,
        numFollowers: profile.num_followers ?? 0,
        numFollowing: profile.num_following ?? 0,
        numFriends: profile.num_friends ?? 0,
        crew: profile.crew?.name ? { id: profile.crew.id, name: profile.crew.name } : null,
        avatarUrl:
          profile.avatar_key && profile.user_id
            ? `https://cdn.highrisegame.com/user/${profile.user_id}/${profile.avatar_key}`
            : null,
        iconUrl:
          profile.icon_key && profile.user_id
            ? `https://cdn.highrisegame.com/user/${profile.user_id}/${profile.icon_key}`
            : null,
        outfit,
      };
    } catch (err: any) {
      console.error("Error fetching Highrise profile:", err);
      throw new Error(err.message || "Failed to fetch Highrise user profile");
    }
  });

export const Route = createFileRoute("/info")({
  validateSearch: (search: Record<string, unknown>) => ({
    user: typeof search.user === "string" ? search.user : "",
  }),
  loaderDeps: ({ search }) => ({ user: search.user }),
  loader: async ({ deps }) => {
    if (!deps.user) return null;
    return await fetchHighriseProfile({ data: deps.user });
  },
  head: () => ({
    meta: [
      { title: "User Info — Highrise Profile Lookup" },
      {
        name: "description",
        content:
          "Lookup Highrise user profiles, User ID, avatar, stats, bio, and outfit items with click-to-copy IDs.",
      },
      { property: "og:title", content: "User Info — Highrise Profile Lookup" },
      {
        property: "og:description",
        content: "Lookup Highrise user profiles, User ID, avatar, and equipped item IDs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InfoPage,
});

function InfoPage() {
  const { user: searchedUser } = Route.useSearch();
  const profile = Route.useLoaderData();
  const navigate = useNavigate();
  const isLoading = useRouterState({ select: (s) => s.isLoading });

  const [inputVal, setInputVal] = useState(searchedUser || "");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim().replace(/^@/, "");
    if (!trimmed) return;
    navigate({
      to: "/info",
      search: { user: trimmed },
    });
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return "Unknown";
    try {
      return new Date(isoString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link to="/" className="text-sm text-muted-foreground hover:underline">
        ← Back to home
      </Link>

      <div className="mt-4 flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Highrise User Lookup</h1>
        <p className="text-muted-foreground">
          Enter any Highrise username to view profile stats, user ID, and equipped outfit items with one-click copy.
        </p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="e.g. VECTOR000"
            className="pl-9 h-11 text-base"
          />
        </div>
        <Button type="submit" disabled={isLoading || !inputVal.trim()} className="h-11 px-6">
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Fetching...
            </>
          ) : (
            "Lookup User"
          )}
        </Button>
      </form>

      {/* Quick Search Chips */}
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span>Try:</span>
        <button
          type="button"
          onClick={() => {
            setInputVal("VECTOR000");
            navigate({ to: "/info", search: { user: "VECTOR000" } });
          }}
          className="rounded-md border bg-muted/50 px-2 py-0.5 hover:bg-muted hover:text-foreground"
        >
          @VECTOR000
        </button>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="mt-12 flex flex-col items-center justify-center py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Fetching profile details from Highrise...</p>
        </div>
      )}

      {/* Not found state */}
      {!isLoading && searchedUser && !profile && (
        <Card className="mt-8 border-destructive/30 bg-destructive/5 text-center py-8">
          <CardHeader>
            <CardTitle className="text-destructive">User not found</CardTitle>
            <CardDescription>
              Could not find Highrise profile for "<span className="font-semibold text-foreground">{searchedUser}</span>". Please check the username and try again.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Profile Display */}
      {!isLoading && profile && (
        <div className="mt-8 space-y-6">
          {/* Main Profile Card */}
          <Card className="overflow-hidden border bg-card">
            <CardContent className="p-6">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                {/* Avatar */}
                <div className="flex flex-col items-center sm:items-start">
                  <div className="relative flex h-32 w-32 items-center justify-center rounded-2xl border bg-muted/40 p-2 shadow-inner">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.username}
                        className="h-full w-full object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <User className="h-14 w-14 text-muted-foreground" />
                    )}
                  </div>
                  {profile.crew && (
                    <Badge variant="outline" className="mt-3 gap-1 text-xs">
                      <Shield className="h-3 w-3" />
                      {profile.crew.name}
                    </Badge>
                  )}
                </div>

                {/* Info & Stats */}
                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-bold text-foreground">
                        {profile.username}
                      </h2>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          ID: {profile.userId}
                        </span>
                        <button
                          onClick={() => copyToClipboard(profile.userId, "user-id")}
                          className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium transition-colors hover:bg-muted"
                          title="Copy User ID"
                        >
                          {copiedId === "user-id" ? (
                            <>
                              <Check className="h-3 w-3 text-green-500" />
                              <span className="text-green-500">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-muted-foreground" />
                              <span>Copy ID</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <a
                      href={`https://highrise.game/profile/${profile.username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/50 px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary"
                    >
                      <span>Highrise Profile</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  {/* Bio */}
                  {profile.bio && (
                    <div className="rounded-lg bg-muted/40 p-3 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap font-sans">
                      {profile.bio}
                    </div>
                  )}

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
                    <div className="rounded-lg border bg-card/50 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Followers</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFollowers.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/50 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Following</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFollowing.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/50 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Friends</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFriends.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/50 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Joined</p>
                      <p className="text-sm font-semibold text-foreground mt-1">
                        {formatDate(profile.joinedAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Equipped Outfit Items Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold tracking-tight">Equipped Items</h3>
                <p className="text-sm text-muted-foreground">
                  Items currently equipped by {profile.username} ({profile.outfit.length} items)
                </p>
              </div>
            </div>

            {profile.outfit.length === 0 ? (
              <p className="text-sm text-muted-foreground">No equipped items visible.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.outfit.map((item, idx) => (
                  <div
                    key={`${item.itemId}-${idx}`}
                    className="flex items-center justify-between rounded-xl border bg-card p-3.5 transition-colors hover:border-primary/50"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground truncate text-sm">
                          {item.name || item.itemId}
                        </span>
                        {item.rarity && item.rarity !== "common" && (
                          <Badge variant="secondary" className="text-[10px] capitalize px-1.5 py-0">
                            {item.rarity}
                          </Badge>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground truncate mt-0.5 select-all">
                        {item.itemId}
                      </p>
                    </div>

                    <button
                      onClick={() => copyToClipboard(item.itemId, `item-${idx}`)}
                      className="shrink-0 rounded-lg border bg-muted/40 p-2 text-xs font-medium transition-colors hover:bg-muted"
                      title="Copy Item ID"
                    >
                      {copiedId === `item-${idx}` ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4 text-muted-foreground" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty State when no search yet */}
      {!searchedUser && (
        <div className="mt-12 rounded-2xl border border-dashed p-10 text-center">
          <User className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <h3 className="mt-3 text-lg font-medium text-foreground">No player selected</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Type a username above (like <span className="font-mono font-medium text-foreground">VECTOR000</span>) to view their profile details and equipped item IDs.
          </p>
        </div>
      )}

      <SiteFooter />
    </main>
  );
}
