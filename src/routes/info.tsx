import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Copy,
  Check,
  ExternalLink,
  Shield,
  User,
  Loader2,
  Shirt,
  Image as ImageIcon,
  DoorOpen,
  Heart,
  MessageCircle,
  Repeat2,
  Users,
  Calendar,
  Sparkles,
} from "lucide-react";

export type OutfitItem = {
  itemId: string;
  name: string;
  rarity: string;
  category?: string | null;
  imageUrl: string;
};

export type HighrisePost = {
  postId: string;
  type: string;
  caption: string | null;
  mediaUrl: string | null;
  mediaType: "image" | "video" | "none";
  numLikes: number;
  numComments: number;
  numReposts: number;
  createdAt: string;
};

export type HighriseRoom = {
  roomId: string;
  dispName: string;
  description: string | null;
  category: string | null;
  numConnected: number;
  thumbnailUrl: string | null;
  createdAt: string | null;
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
  posts: HighrisePost[];
  rooms: HighriseRoom[];
};

export const fetchHighriseProfile = createServerFn({ method: "GET" })
  .validator((username: string) => username)
  .handler(async ({ data: username }): Promise<HighriseUserProfile | null> => {
    const cleanUsername = username.trim().replace(/^@/, "");
    if (!cleanUsername) return null;

    try {
      // 1. Fetch profile HTML for user profile details and outfit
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

      const userId: string = profile.user_id;

      // Map outfit items with direct Highrise CDN images
      const outfit: OutfitItem[] = Array.isArray(profile.outfit)
        ? profile.outfit.map((item: any) => {
            const itemId = item.item_id || "";
            return {
              itemId,
              name: item.name || itemId || "Item",
              rarity: item.rarity || "common",
              category: item.category || null,
              imageUrl: `https://cdn.highrisegame.com/avatar/${itemId}.png`,
            };
          })
        : [];

      // 2. Fetch User Posts
      let posts: HighrisePost[] = [];
      try {
        const postsRes = await fetch(
          `https://webapi.highrise.game/posts?author_id=${userId}&limit=20`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0",
              Accept: "application/json",
            },
          }
        );

        let postsJson = postsRes.ok ? await postsRes.json() : null;
        if (!postsJson?.posts?.length) {
          // Fallback to user_id parameter if author_id returned nothing
          const fallbackRes = await fetch(
            `https://webapi.highrise.game/posts?user_id=${userId}&limit=20`,
            {
              headers: {
                "User-Agent": "Mozilla/5.0",
                Accept: "application/json",
              },
            }
          );
          if (fallbackRes.ok) {
            postsJson = await fallbackRes.json();
          }
        }

        if (Array.isArray(postsJson?.posts)) {
          posts = postsJson.posts.map((p: any) => {
            const fileKey: string | null = p.file_key || null;
            let mediaUrl: string | null = null;
            let mediaType: "image" | "video" | "none" = "none";

            if (fileKey) {
              mediaUrl = `https://d4v5j9dz6t9fz.cloudfront.net/${fileKey}`;
              if (fileKey.endsWith(".mp4") || fileKey.endsWith(".mov")) {
                mediaType = "video";
              } else {
                mediaType = "image";
              }
            }

            return {
              postId: p.post_id || "",
              type: p.type || "text",
              caption: p.caption || null,
              mediaUrl,
              mediaType,
              numLikes: p.num_likes ?? 0,
              numComments: p.num_comments ?? 0,
              numReposts: p.num_reposts ?? 0,
              createdAt: p.created_at || "",
            };
          });
        }
      } catch (err) {
        console.warn("Could not fetch posts:", err);
      }

      // 3. Fetch User Rooms
      let rooms: HighriseRoom[] = [];
      try {
        const roomsRes = await fetch(
          `https://webapi.highrise.game/rooms?owner_id=${userId}&limit=20`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0",
              Accept: "application/json",
            },
          }
        );

        if (roomsRes.ok) {
          const roomsJson = await roomsRes.json();
          if (Array.isArray(roomsJson?.rooms)) {
            rooms = roomsJson.rooms.map((r: any) => ({
              roomId: r.room_id || "",
              dispName: r.disp_name || "Room",
              description: r.description || null,
              category: r.category || null,
              numConnected: r.num_connected ?? 0,
              thumbnailUrl: r.thumbnail_url || null,
              createdAt: r.created_at || null,
            }));
          }
        }
      } catch (err) {
        console.warn("Could not fetch rooms:", err);
      }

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
        posts,
        rooms,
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
      { title: "User Info — Highrise Profile, Outfit, Posts & Rooms" },
      {
        name: "description",
        content:
          "Lookup Highrise user profiles, equipped item images and IDs, user posts, and owned rooms.",
      },
      { property: "og:title", content: "User Info — Highrise Profile Lookup" },
      {
        property: "og:description",
        content: "Lookup Highrise user outfit items with images, posts, and rooms.",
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
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/" className="text-sm text-muted-foreground hover:underline">
        ← Back to home
      </Link>

      <div className="mt-4 flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Highrise User Lookup</h1>
        <p className="text-muted-foreground">
          Enter any Highrise username to inspect player profile, equipped item pictures & IDs, feed posts, and created rooms.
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
        <div className="mt-12 flex flex-col items-center justify-center py-16 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="mt-4 text-base font-medium">Fetching details from Highrise...</p>
          <p className="text-xs text-muted-foreground mt-1">
            Loading profile stats, equipped items, posts, and rooms
          </p>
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
        <div className="mt-8 space-y-8">
          {/* Main Profile Header Card */}
          <Card className="overflow-hidden border bg-card shadow-sm">
            <CardContent className="p-6">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                {/* Avatar */}
                <div className="flex flex-col items-center sm:items-start shrink-0">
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
                      <Shield className="h-3 w-3 text-primary" />
                      {profile.crew.name}
                    </Badge>
                  )}
                </div>

                {/* Info & Stats */}
                <div className="flex-1 space-y-4 min-w-0">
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
                      className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/60 px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary"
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
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-1">
                    <div className="rounded-lg border bg-card/60 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Followers</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFollowers.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/60 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Following</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFollowing.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/60 p-3 text-center">
                      <p className="text-xs text-muted-foreground">Friends</p>
                      <p className="text-lg font-bold text-foreground mt-0.5">
                        {profile.numFriends.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card/60 p-3 text-center">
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

          {/* Tabs for Outfit Items / Posts / Rooms */}
          <Tabs defaultValue="outfit" className="w-full">
            <TabsList className="grid w-full grid-cols-3 h-12">
              <TabsTrigger value="outfit" className="gap-2 text-sm font-medium">
                <Shirt className="h-4 w-4" />
                <span>Outfit ({profile.outfit.length})</span>
              </TabsTrigger>
              <TabsTrigger value="posts" className="gap-2 text-sm font-medium">
                <ImageIcon className="h-4 w-4" />
                <span>Posts ({profile.posts.length})</span>
              </TabsTrigger>
              <TabsTrigger value="rooms" className="gap-2 text-sm font-medium">
                <DoorOpen className="h-4 w-4" />
                <span>Rooms ({profile.rooms.length})</span>
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: OUTFIT ITEMS WITH IMAGES */}
            <TabsContent value="outfit" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Equipped Items</h3>
                  <p className="text-sm text-muted-foreground">
                    Items currently worn by {profile.username}. Click any ID to copy.
                  </p>
                </div>
              </div>

              {profile.outfit.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                  No equipped items visible for this player.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {profile.outfit.map((item, idx) => (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/50"
                    >
                      {/* Item Image Thumbnail */}
                      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border bg-muted/30 p-1">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-contain"
                          loading="lazy"
                          onError={(e) => {
                            // If direct image fails to load, hide image tag
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                        <Sparkles className="absolute -z-10 h-5 w-5 text-muted-foreground/30" />
                      </div>

                      {/* Item Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-foreground truncate text-sm">
                            {item.name || item.itemId}
                          </span>
                          {item.rarity && item.rarity !== "common" && (
                            <Badge variant="secondary" className="text-[10px] capitalize px-1.5 py-0">
                              {item.rarity}
                            </Badge>
                          )}
                          {item.category && (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground px-1.5 py-0">
                              {item.category}
                            </Badge>
                          )}
                        </div>
                        <p className="font-mono text-xs text-muted-foreground truncate mt-1 select-all">
                          {item.itemId}
                        </p>
                      </div>

                      {/* Copy Button */}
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
            </TabsContent>

            {/* TAB 2: POSTS */}
            <TabsContent value="posts" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Recent Posts</h3>
                  <p className="text-sm text-muted-foreground">
                    Public newsfeed posts, photos, and captions shared by {profile.username}.
                  </p>
                </div>
              </div>

              {profile.posts.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                  No public posts found for this player.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {profile.posts.map((post) => (
                    <Card key={post.postId} className="overflow-hidden border bg-card flex flex-col justify-between">
                      {/* Media Header (Image or Video) */}
                      {post.mediaUrl && (
                        <div className="relative aspect-square w-full overflow-hidden bg-black/5 border-b">
                          {post.mediaType === "video" ? (
                            <video
                              src={post.mediaUrl}
                              controls
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={post.mediaUrl}
                              alt={post.caption || "Highrise post"}
                              className="h-full w-full object-cover transition-transform hover:scale-105 duration-300"
                              loading="lazy"
                            />
                          )}
                        </div>
                      )}

                      <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        {/* Caption / Text */}
                        {post.caption ? (
                          <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                            {post.caption}
                          </p>
                        ) : !post.mediaUrl ? (
                          <p className="text-sm italic text-muted-foreground">Post content</p>
                        ) : null}

                        {/* Post Footer & Meta */}
                        <div className="pt-2 border-t flex items-center justify-between text-xs text-muted-foreground">
                          {/* Metrics */}
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1">
                              <Heart className="h-3.5 w-3.5 text-rose-500 fill-rose-500/20" />
                              {post.numLikes}
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageCircle className="h-3.5 w-3.5" />
                              {post.numComments}
                            </span>
                            {post.numReposts > 0 && (
                              <span className="flex items-center gap-1">
                                <Repeat2 className="h-3.5 w-3.5" />
                                {post.numReposts}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span>{formatDate(post.createdAt)}</span>
                            <a
                              href={`https://highrise.game/post/${post.postId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-foreground inline-flex items-center"
                              title="Open post on Highrise"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* TAB 3: ROOMS */}
            <TabsContent value="rooms" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Owned Rooms</h3>
                  <p className="text-sm text-muted-foreground">
                    Rooms created or owned by {profile.username}.
                  </p>
                </div>
              </div>

              {profile.rooms.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                  No public rooms found for this player.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {profile.rooms.map((room) => (
                    <Card key={room.roomId} className="overflow-hidden border bg-card flex flex-col justify-between">
                      {room.thumbnailUrl && (
                        <div className="aspect-video w-full overflow-hidden bg-muted/30 border-b">
                          <img
                            src={room.thumbnailUrl}
                            alt={room.dispName}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      )}

                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-base text-foreground">
                              {room.dispName}
                            </h4>
                            {room.category && (
                              <Badge variant="outline" className="mt-1 text-xs capitalize">
                                {room.category}
                              </Badge>
                            )}
                          </div>

                          <Badge variant="secondary" className="gap-1 text-xs shrink-0">
                            <Users className="h-3 w-3" />
                            {room.numConnected} Online
                          </Badge>
                        </div>

                        {room.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {room.description}
                          </p>
                        )}

                        <div className="pt-2 border-t flex items-center justify-between">
                          <span className="font-mono text-xs text-muted-foreground truncate mr-2">
                            ID: {room.roomId}
                          </span>
                          <button
                            onClick={() => copyToClipboard(room.roomId, `room-${room.roomId}`)}
                            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium hover:bg-muted"
                          >
                            {copiedId === `room-${room.roomId}` ? (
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
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Empty State when no search yet */}
      {!searchedUser && (
        <div className="mt-12 rounded-2xl border border-dashed p-10 text-center">
          <User className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <h3 className="mt-3 text-lg font-medium text-foreground">No player selected</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Type a username above (like <span className="font-mono font-medium text-foreground">VECTOR000</span>) to view their profile, outfit pictures, feed posts, and rooms.
          </p>
        </div>
      )}

      <SiteFooter />
    </main>
  );
}
