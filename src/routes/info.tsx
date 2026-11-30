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
  Store,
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
  Mic,
  MicOff,
  Radio,
  Clock,
  Quote,
  Palette,
  Hash,
  Share2,
  Crown,
  Award,
  Sliders,
  Tag,
  Activity,
  Layers,
  Info,
  CheckCheck,
  Lock,
  Unlock,
} from "lucide-react";

export type StorefrontItem = {
  itemId: string;
  name: string;
  rarity: string;
  category?: string | null;
  imageUrl: string;
};

export type OutfitItem = {
  itemId: string;
  name: string;
  rarity: string;
  category?: string | null;
  imageUrl: string;
  accountBound?: boolean | null;
};

export type HighrisePost = {
  postId: string;
  type: string;
  text: string | null;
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
  rawName?: string;
  description: string | null;
  category: string | null;
  numConnected: number;
  maxCount: number;
  language?: string | null;
  thumbnailUrl: string | null;
  appLink: string;
  createdAt: string | null;
};

export type ActiveRoomInfo = {
  roomId: string;
  roomName?: string | null;
  numConnected?: number | null;
};

export type HighriseUserProfile = {
  userId: string;
  username: string;
  bio: string;
  joinedAt: string | null;
  lastOnlineIn: string | number | null;
  numFollowers: number;
  numFollowing: number;
  numFriends: number;
  crew: { id: string; name: string } | null;
  avatarUrl: string | null;
  iconUrl: string | null;
  discordId: string | null;
  voiceEnabled: boolean;
  isDesigner: boolean;
  isStaff: boolean;
  hasCreatureClub: boolean;
  hasNftAvatar: boolean;
  bodyScale: string;
  bodyScaleItemId: string | null;
  colorPalettes: { skin?: string; eyes?: string } | null;
  rarityCounts: { [key: string]: number };
  badge: string | number | null;
  countryCode: string | null;
  activeRoom: ActiveRoomInfo | null;
  outfit: OutfitItem[];
  posts: HighrisePost[];
  rooms: HighriseRoom[];
  storefront: StorefrontItem[];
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

      // 2. Fetch extra user details from webapi.highrise.game/users/{userId}
      let apiUser: any = {};
      try {
        const userRes = await fetch(`https://webapi.highrise.game/users/${userId}`, {
          headers: {
            "User-Agent": "Mozilla/5.0",
            Accept: "application/json",
          },
        });
        if (userRes.ok) {
          const userJson = await userRes.json();
          apiUser = userJson?.user || {};
        }
      } catch (err) {
        console.warn("Could not fetch user details from webapi:", err);
      }

      // Map outfit items with direct Highrise CDN images and account_bound status from apiUser
      const apiOutfitMap = new Map<string, any>();
      if (Array.isArray(apiUser.outfit)) {
        apiUser.outfit.forEach((item: any) => {
          if (item?.item_id) {
            apiOutfitMap.set(item.item_id, item);
          }
        });
      }

      const outfit: OutfitItem[] = Array.isArray(profile.outfit)
        ? profile.outfit.map((item: any) => {
            const itemId = item.item_id || "";
            const apiItem = apiOutfitMap.get(itemId);
            return {
              itemId,
              name: item.name || apiItem?.name || itemId || "Item",
              rarity: item.rarity || apiItem?.rarity || "common",
              category: item.category || apiItem?.category || null,
              accountBound:
                apiItem?.account_bound !== undefined
                  ? Boolean(apiItem.account_bound)
                  : null,
              imageUrl: `https://cdn.highrisegame.com/avatar/${itemId}.png`,
            };
          })
        : [];

      // 3. Fetch User Posts (Handling both text posts and media posts)
      let posts: HighrisePost[] = [];
      try {
        const postsRes = await fetch(
          `https://webapi.highrise.game/posts?author_id=${userId}&limit=25`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0",
              Accept: "application/json",
            },
          }
        );

        let postsJson = postsRes.ok ? await postsRes.json() : null;
        if (!postsJson?.posts?.length) {
          const fallbackRes = await fetch(
            `https://webapi.highrise.game/posts?user_id=${userId}&limit=25`,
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

            // Extract text from caption, or body.text if text-only post
            let postText: string | null = null;
            if (typeof p.caption === "string" && p.caption.trim()) {
              postText = p.caption.trim();
            } else if (p.body) {
              if (typeof p.body === "string" && p.body.trim()) {
                postText = p.body.trim();
              } else if (typeof p.body === "object" && typeof p.body.text === "string") {
                postText = p.body.text.trim();
              }
            }

            return {
              postId: p.post_id || "",
              type: p.type || (mediaUrl ? "photo" : "text"),
              text: postText,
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

      // 3.5. Fetch User Storefront Showcase Items
      let storefront: StorefrontItem[] = [];
      try {
        const storeRes = await fetch("https://highrise.game/web/api", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Origin: "https://highrise.game",
            Referer: "https://highrise.game/",
          },
          body: JSON.stringify({
            _type: "GetUserStorefrontRequest",
            user_id: userId,
          }),
        });

        if (storeRes.ok) {
          const storeJson = await storeRes.json();
          if (Array.isArray(storeJson?.storefront)) {
            storefront = storeJson.storefront.map((item: any) => {
              const itemId = item.item_id || "";
              return {
                itemId,
                name: item.name || itemId || "Item",
                rarity: item.rarity || "common",
                category: item.category || null,
                imageUrl: `https://cdn.highrisegame.com/avatar/${itemId}.png`,
              };
            });
          }
        }
      } catch (err) {
        console.warn("Could not fetch user storefront:", err);
      }

      // 4. Fetch User Rooms via Highrise Web API (GetUserRoomsRequest)
      let rooms: HighriseRoom[] = [];
      try {
        const roomsRes = await fetch("https://highrise.game/web/api", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Origin: "https://highrise.game",
            Referer: "https://highrise.game/",
          },
          body: JSON.stringify({
            _type: "GetUserRoomsRequest",
            user_id: userId,
          }),
        });

        if (roomsRes.ok) {
          const roomsJson = await roomsRes.json();
          if (Array.isArray(roomsJson?.rooms)) {
            rooms = roomsJson.rooms.map((r: any) => {
              const rawName = r.name || "Room";
              // Remove Highrise hex color codes like <#0173DF>
              const cleanName = rawName.replace(/<#[0-9a-fA-F]{6}>/g, "").trim();
              const mediaUrl =
                r.media_url && r.media_url !== "None" && typeof r.media_url === "string"
                  ? r.media_url
                  : null;

              return {
                roomId: r.room_id || "",
                dispName: cleanName || rawName,
                rawName,
                description: r.description && r.description !== "None" ? r.description : null,
                category: r.category || null,
                numConnected: r.current_count ?? 0,
                maxCount: r.max_count ?? 0,
                language: r.language || null,
                thumbnailUrl: mediaUrl,
                appLink: `https://highrise.sng.link/Bxfcy/4npc?_dl=https%3A%2F%2Fhigh.rs%2Froom%3Fid%3D${r.room_id}`,
                createdAt: null,
              };
            });
          }
        }
      } catch (err) {
        console.warn("Could not fetch user rooms from web api:", err);
      }

      // Parse active room if available
      let activeRoom: ActiveRoomInfo | null = null;
      if (apiUser.active_room) {
        if (typeof apiUser.active_room === "string") {
          activeRoom = { roomId: apiUser.active_room };
        } else if (typeof apiUser.active_room === "object") {
          activeRoom = {
            roomId: apiUser.active_room.room_id || apiUser.active_room.id || "",
            roomName: apiUser.active_room.disp_name || apiUser.active_room.name || null,
            numConnected: apiUser.active_room.num_connected ?? null,
          };
        }
      }

            // Extract equipped avatar items for body scale and web3/creature badges
      const equippedItems: any[] = Array.isArray(profile.equipped_avatar_items)
        ? profile.equipped_avatar_items
        : [];

      const scaleItem = equippedItems.find(
        (it: any) => typeof it?.item_id === "string" && it.item_id.startsWith("humanoid-size-")
      );
      const bodyScaleItemId = scaleItem?.item_id || null;
      let bodyScale = "Standard Default";
      if (bodyScaleItemId === "humanoid-size-taller2") bodyScale = "Tall 2 (Maximum)";
      else if (bodyScaleItemId === "humanoid-size-taller") bodyScale = "Tall (Increased)";
      else if (bodyScaleItemId === "humanoid-size-shorter") bodyScale = "Short (Compact)";
      else if (bodyScaleItemId === "humanoid-size-shorter2") bodyScale = "Short 2 (Minimum)";

      // Determine roles strictly to prevent false classifications
      const rawBadge = profile.badge ?? apiUser.badge ?? null;
      const isStaff =
        rawBadge === 2 ||
        rawBadge === "2" ||
        String(profile.username).toLowerCase() === "highrise" ||
        String(profile.username).toLowerCase() === "highrisesupport";
      const isDesigner = Boolean(profile.is_designer || apiUser.is_designer);

      const hasNftAvatar = equippedItems.some((it: any) => Boolean(it.nft_metadata || it.nfi_metadata));
      const hasCreatureClub = Boolean(hasNftAvatar);

      // Appearance Hex Palettes
      let colorPalettes: { skin?: string; eyes?: string } | null = null;
      if (Array.isArray(apiUser.outfit)) {
        const skinItem = apiUser.outfit.find(
          (it: any) => it.item_id === "nose-n_01" || it.item_id === "body-flesh"
        );
        const eyeItem = apiUser.outfit.find(
          (it: any) => typeof it.item_id === "string" && it.item_id.startsWith("eye-")
        );
        const skinHex = skinItem?.colors?.palettes?.[0]?.[0] || null;
        const eyeHex = eyeItem?.colors?.palettes?.[0]?.[0] || null;
        if (skinHex || eyeHex) {
          colorPalettes = {
            skin: skinHex ? `#${skinHex}` : undefined,
            eyes: eyeHex ? `#${eyeHex}` : undefined,
          };
        }
      }

      // Rarity counts
      const rarityCounts: { [key: string]: number } = {};
      outfit.forEach((item) => {
        const r = (item.rarity || "common").toLowerCase().replace("_", "");
        rarityCounts[r] = (rarityCounts[r] || 0) + 1;
      });

// Avatar & icon URLs
      const avatarUrl =
        apiUser.avatar_url ||
        (profile.avatar_key && profile.user_id
          ? `https://cdn.highrisegame.com/user/${profile.user_id}/${profile.avatar_key}`
          : null);

      const iconUrl =
        apiUser.icon_url ||
        (profile.icon_key && profile.user_id
          ? `https://cdn.highrisegame.com/user/${profile.user_id}/${profile.icon_key}`
          : null);

            return {
        userId: profile.user_id,
        username: profile.username,
        bio: profile.bio || "",
        joinedAt: apiUser.joined_at || profile.joined_at || null,
        lastOnlineIn:
          profile.last_online_in !== undefined && profile.last_online_in !== null
            ? profile.last_online_in
            : apiUser.last_online_in || null,
        numFollowers: profile.num_followers ?? apiUser.num_followers ?? 0,
        numFollowing: profile.num_following ?? apiUser.num_following ?? 0,
        numFriends: profile.num_friends ?? apiUser.num_friends ?? 0,
        crew: profile.crew?.name ? { id: profile.crew.id, name: profile.crew.name } : null,
        avatarUrl,
        iconUrl,
        discordId: apiUser.discord_id ? String(apiUser.discord_id) : null,
        storefront,
        voiceEnabled: Boolean(apiUser.voice_enabled),
        isDesigner,
        isStaff,
        hasCreatureClub,
        hasNftAvatar,
        bodyScale,
        bodyScaleItemId,
        colorPalettes,
        rarityCounts,
        badge: profile.badge || null,
        countryCode: apiUser.country_code || null,
        activeRoom,
        outfit,
        posts,
        rooms,
      };
    } catch (err) {
      console.error("Error in fetchHighriseProfile:", err);
      throw err;
    }
  });

export const Route = createFileRoute("/info")({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      user: typeof search.user === "string" ? search.user : undefined,
    };
  },
  loaderDeps: ({ search: { user } }) => ({ user }),
  loader: async ({ deps: { user } }) => {
    if (!user) return { profile: null, searchedUser: "" };
    try {
      const profile = await fetchHighriseProfile({ data: user });
      return { profile, searchedUser: user };
    } catch (err) {
      return { profile: null, searchedUser: user };
    }
  },
  component: InfoPage,
});

function parseSafeDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  try {
    // Replace space with T to handle "YYYY-MM-DD HH:MM:SS" reliably across all browsers (including Safari)
    const sanitized = String(dateStr).trim().replace(" ", "T");
    const d = new Date(sanitized);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function calculateAccountAge(joinedAt: string | null | undefined): string {
  const joined = parseSafeDate(joinedAt);
  if (!joined) return "";
  try {
    const now = new Date();
    let years = now.getFullYear() - joined.getFullYear();
    let months = now.getMonth() - joined.getMonth();
    let days = now.getDate() - joined.getDate();
    if (days < 0) {
      months--;
      days += 30;
    }
    if (months < 0) {
      years--;
      months += 12;
    }
    if (years > 0) {
      return months > 0 ? `${years}y ${months}m` : `${years}y`;
    }
    if (months > 0) return `${months}m`;
    return `${Math.max(1, days)}d`;
  } catch {
    return "";
  }
}

function parseHighriseLastOnline(
  value: string | number | null | undefined,
  hasActiveRoom: boolean = false
): { text: string; isOnline: boolean } {
  if (hasActiveRoom) {
    return { text: "Online (in room)", isOnline: true };
  }

  if (value === null || value === undefined) {
    return { text: "Offline", isOnline: false };
  }

  // Case 1: Relative seconds as used by Highrise official web (0 = now, -60 = 1m ago)
  if (typeof value === "number") {
    // Highrise rule: if within 300 seconds (5 mins), user is Online
    if (value >= -300) {
      return { text: "Online now", isOnline: true };
    }
    const absSecs = Math.abs(value);
    const mins = Math.floor(absSecs / 60);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (mins < 60) {
      return { text: `Active ${mins}m ago`, isOnline: false };
    } else if (hours < 24) {
      return { text: `Active ${hours}h ago`, isOnline: false };
    } else {
      return { text: `Active ${days}d ago`, isOnline: false };
    }
  }

  // Case 2: ISO Date string or numeric string
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^-?\d+$/.test(trimmed)) {
      return parseHighriseLastOnline(parseInt(trimmed, 10), hasActiveRoom);
    }

    try {
      const date = new Date(trimmed);
      if (isNaN(date.getTime())) return { text: "Offline", isOnline: false };
      const now = new Date();
      const diffSecs = Math.floor((now.getTime() - date.getTime()) / 1000);

      if (diffSecs <= 300) {
        return { text: "Online now", isOnline: true };
      }
      const mins = Math.floor(diffSecs / 60);
      const hours = Math.floor(mins / 60);
      const days = Math.floor(hours / 24);

      if (mins < 60) {
        return { text: `Active ${mins}m ago`, isOnline: false };
      } else if (hours < 24) {
        return { text: `Active ${hours}h ago`, isOnline: false };
      } else {
        return { text: `Active ${days}d ago`, isOnline: false };
      }
    } catch {
      return { text: "Offline", isOnline: false };
    }
  }

  return { text: "Offline", isOnline: false };
}

function InfoPage() {
  const { profile, searchedUser } = Route.useLoaderData();
  const searchParams = Route.useSearch();
  const navigate = useNavigate();
  const routerState = useRouterState();
  const isLoading = routerState.isLoading;

  const [inputVal, setInputVal] = useState(searchParams.user || "");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim().replace(/^@/, "");
    if (!trimmed) return;
    navigate({
      to: "/info",
      search: { user: trimmed },
    });
  };

    const copyAllItemIds = () => {
    if (!profile?.outfit?.length) return;
    const ids = profile.outfit.map((i) => i.itemId).join(", ");
    navigator.clipboard.writeText(ids);
    setCopiedAll(true);
    setTimeout(() => {
      setCopiedAll(false);
    }, 1500);
  };

const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId(null);
    }, 1500);
  };

  const formatDate = (isoString: string | null | undefined) => {
    const d = parseSafeDate(isoString);
    if (!d) return "N/A";
    try {
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return isoString || "N/A";
    }
  };

  const accountAge = profile ? calculateAccountAge(profile.joinedAt) : "";
  const joinedDate = profile?.joinedAt ? parseSafeDate(profile.joinedAt) : null;

  let veteranTier: { label: string; color: string } | null = null;
  if (joinedDate) {
    const joinYear = joinedDate.getFullYear();
    const diffYears = (new Date().getTime() - joinedDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    if (joinYear <= 2016) {
      veteranTier = {
        label: "OG Veteran (2014-2016)",
        color: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
      };
    } else if (diffYears >= 4) {
      veteranTier = {
        label: `Veteran (${Math.floor(diffYears)}+y)`,
        color: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30",
      };
    } else if (diffYears < 0.5) {
      veteranTier = {
        label: "Newcomer (<6m)",
        color: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
      };
    }
  }

  const onlineStatus = profile
    ? parseHighriseLastOnline(profile.lastOnlineIn, Boolean(profile.activeRoom))
    : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/" className="text-sm text-muted-foreground hover:underline">
        ← Back to home
      </Link>

      <div className="mt-4 flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Highrise User Lookup</h1>
        <p className="text-muted-foreground">
          Lookup detailed player stats, full avatar render, equipped items & IDs, feed posts, and created rooms.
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
            Loading profile stats, avatar, equipped items, posts, and rooms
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
            {/* Active Room Banner if in a room */}
            {profile.activeRoom && (
              <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span>
                    Currently in Room: <strong>{profile.activeRoom.roomName || profile.activeRoom.roomId}</strong>
                  </span>
                  {profile.activeRoom.numConnected !== null && profile.activeRoom.numConnected !== undefined && (
                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5 h-4">
                      {profile.activeRoom.numConnected} online
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(profile.activeRoom!.roomId, "active-room")}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                  >
                    {copiedId === "active-room" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === "active-room" ? "Copied" : "Copy Room ID"}</span>
                  </button>
                  <a
                    href={`https://highrise.game/room/${profile.activeRoom.roomId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 hover:underline"
                  >
                    <span>Join</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}

            <CardContent className="p-6">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                {/* Left Side: Avatar Showcase (Icon + Full Avatar) */}
                <div className="flex flex-col items-center shrink-0 gap-3">
                  {/* Avatar Box with Full Render */}
                  <div className="relative group flex h-52 w-44 items-center justify-center rounded-2xl border bg-gradient-to-b from-muted/50 to-muted/20 p-2 shadow-inner overflow-hidden">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={`${profile.username} Avatar`}
                        className="h-full w-full object-contain filter drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : profile.iconUrl ? (
                      <img
                        src={profile.iconUrl}
                        alt={profile.username}
                        className="h-28 w-28 object-contain rounded-full"
                        loading="lazy"
                      />
                    ) : (
                      <User className="h-16 w-16 text-muted-foreground" />
                    )}

                    {/* Online status indicator badge */}
                    {onlineStatus && (
                      <div className={`absolute top-2 left-2 flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border shadow-xs ${
                        onlineStatus.isOnline
                          ? "bg-emerald-600 text-white border-emerald-500"
                          : "bg-background/90 text-muted-foreground border-border"
                      }`}>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            onlineStatus.isOnline ? "bg-white animate-pulse" : "bg-zinc-400"
                          }`}
                        />
                        <span>{onlineStatus.text}</span>
                      </div>
                    )}

                    {/* View full avatar button overlay */}
                    {profile.avatarUrl && (
                      <a
                        href={profile.avatarUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity rounded-md bg-background/90 border p-1.5 text-xs shadow-xs hover:bg-muted"
                        title="View Full Resolution Avatar"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-foreground" />
                      </a>
                    )}
                  </div>

                  {/* Quick status under avatar */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-[200px]">
                    {profile.crew && (
                      <Badge variant="outline" className="gap-1 text-xs max-w-[190px] truncate" title={`Crew: ${profile.crew.name}`}>
                        <Shield className="h-3 w-3 text-primary shrink-0" />
                        <span className="truncate">{profile.crew.name}</span>
                      </Badge>
                    )}
                    {profile.bodyScale && profile.bodyScale !== "Standard Default" && (
                      <Badge variant="secondary" className="gap-1 text-[11px] bg-muted/60 text-muted-foreground border">
                        <span>🧍 {profile.bodyScale}</span>
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Right Side: Info & Stats */}
                <div className="flex-1 space-y-4 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-2xl font-bold text-foreground">
                          {profile.username}
                        </h2>
                        {profile.countryCode && (
                          <span className="text-sm uppercase font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {profile.countryCode}
                          </span>
                        )}
                      </div>

                      {/* Prominent Role & Rank Badges */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {profile.isStaff && (
                          <Badge className="gap-1 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-semibold shadow-xs">
                            <Crown className="h-3.5 w-3.5" />
                            <span>Highrise Staff</span>
                          </Badge>
                        )}

                        {profile.isDesigner && (
                          <a
                            href={`https://highrise.game/catalog/designer-profile/${profile.username}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center"
                          >
                            <Badge className="gap-1 bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 text-xs font-semibold hover:bg-purple-500/25 transition-colors cursor-pointer">
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>Official Designer ↗</span>
                            </Badge>
                          </a>
                        )}

                        {profile.hasCreatureClub && (
                          <Badge className="gap-1 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 text-xs font-semibold">
                            <Tag className="h-3.5 w-3.5" />
                            <span>Creature Club</span>
                          </Badge>
                        )}

                        {profile.voiceEnabled ? (
                          <Badge
                            className="gap-1 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-medium"
                            title="Voice Chat Enabled (Age Verified 18+)"
                          >
                            <Mic className="h-3.5 w-3.5" />
                            <span>Voice (18+)</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 text-xs text-muted-foreground/70 border-dashed"
                            title="Voice Chat Disabled"
                          >
                            <MicOff className="h-3.5 w-3.5" />
                            <span>No Voice</span>
                          </Badge>
                        )}

                        {veteranTier && (
                          <Badge className={`gap-1 border text-xs font-medium ${veteranTier.color}`}>
                            <Award className="h-3.5 w-3.5" />
                            <span>{veteranTier.label}</span>
                          </Badge>
                        )}

                        {!profile.isStaff && !profile.isDesigner && !profile.hasCreatureClub && (
                          <Badge variant="outline" className="gap-1 text-xs text-muted-foreground">
                            <User className="h-3.5 w-3.5" />
                            <span>Player</span>
                          </Badge>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2">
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

                    <div className="flex items-center gap-2">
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
                  </div>

                  {/* Discord ID Banner if connected */}
                  {profile.discordId && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 rounded-lg border border-[#5865F2]/30 bg-[#5865F2]/10 px-3.5 py-2.5 text-xs text-foreground">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#5865F2] text-white text-xs font-bold shadow-xs">
                          D
                        </span>
                        <span>
                          Discord ID: <span className="font-mono font-bold text-foreground">{profile.discordId}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          onClick={() => copyToClipboard(profile.discordId!, "discord-id")}
                          className="inline-flex items-center gap-1 rounded border border-[#5865F2]/30 bg-background/80 px-2.5 py-1 text-xs font-medium hover:bg-background transition-colors"
                          title="Copy Discord ID"
                        >
                          {copiedId === "discord-id" ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-green-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy ID</span>
                            </>
                          )}
                        </button>
                        <a
                          href={`https://discord.com/users/${profile.discordId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded bg-[#5865F2] px-3 py-1 text-xs font-medium text-white hover:bg-[#4752C4] shadow-xs transition-colors"
                          title="Open Discord Profile in browser or app"
                        >
                          <span>Open Discord</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  )}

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
                      <p className="text-xs text-muted-foreground">Account Age</p>
                      <p className="text-sm font-semibold text-foreground mt-1">
                        {accountAge || formatDate(profile.joinedAt)}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5" title="Registration Date">
                        Joined {formatDate(profile.joinedAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tabs for Outfit Items / Posts / Rooms */}
          <Tabs defaultValue="outfit" className="w-full">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto p-1 gap-1 bg-muted/60">
              <TabsTrigger value="outfit" className="gap-2 py-2.5 text-xs sm:text-sm font-medium">
                <Shirt className="h-4 w-4" />
                <span>Outfit ({profile.outfit.length})</span>
              </TabsTrigger>
              <TabsTrigger value="storefront" className="gap-2 py-2.5 text-xs sm:text-sm font-medium">
                <Store className="h-4 w-4" />
                <span>Storefront ({profile.storefront.length})</span>
              </TabsTrigger>
              <TabsTrigger value="rooms" className="gap-2 py-2.5 text-xs sm:text-sm font-medium">
                <DoorOpen className="h-4 w-4" />
                <span>Rooms ({profile.rooms.length})</span>
              </TabsTrigger>
              <TabsTrigger value="posts" className="gap-2 py-2.5 text-xs sm:text-sm font-medium">
                <ImageIcon className="h-4 w-4" />
                <span>Posts ({profile.posts.length})</span>
              </TabsTrigger>
              <TabsTrigger value="specs" className="gap-2 py-2.5 text-xs sm:text-sm font-medium">
                <Sliders className="h-4 w-4" />
                <span>Specs & Details</span>
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: OUTFIT ITEMS WITH IMAGES */}
            <TabsContent value="outfit" className="mt-6 space-y-4">

              {/* Outfit Overview Banner */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-lg border bg-card/60 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground mr-1">
                    Equipped:
                  </span>
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <span>🧍 {profile.bodyScale}</span>
                  </Badge>
                  {Object.entries(profile.rarityCounts || {}).map(([rarity, count]) => (
                    <Badge
                      key={rarity}
                      variant="outline"
                      className="text-xs uppercase font-mono tracking-wider"
                    >
                      {count} {rarity}
                    </Badge>
                  ))}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyAllItemIds}
                  className="gap-1.5 text-xs w-full sm:w-auto"
                >
                  {copiedAll ? (
                    <>
                      <CheckCheck className="h-3.5 w-3.5 text-green-500" />
                      <span className="text-green-500 font-medium">Copied All Item IDs!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Copy All Item IDs</span>
                    </>
                  )}
                </Button>
              </div>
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
                  No equipped items found on this avatar.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {profile.outfit.map((item) => (
                    <Card
                      key={item.itemId}
                      className="group overflow-hidden border bg-card transition-all hover:shadow-md"
                    >
                      <CardContent className="p-4 flex items-center gap-3">
                        {/* Highrise item thumbnail image */}
                        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border bg-muted/40 p-1 group-hover:scale-105 transition-transform">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-contain"
                            loading="lazy"
                            onError={(e) => {
                              // If image fails to load, replace with fallback
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        </div>

                        {/* Item Details */}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-sm truncate text-foreground">
                              {item.name}
                            </span>
                            <Badge variant="outline" className="text-[10px] capitalize shrink-0 py-0 px-1.5 h-4">
                              {item.rarity || "Common"}
                            </Badge>
                          </div>

                          {item.category && (
                            <p className="text-xs text-muted-foreground capitalize">
                              {item.category}
                            </p>
                          )}

                          <div className="flex items-center gap-1.5 pt-1">
                            {item.accountBound === true ? (
                              <Badge variant="secondary" className="gap-1 text-[10px] text-muted-foreground bg-muted/60 border h-4 py-0 px-1.5">
                                <Lock className="h-2.5 w-2.5" />
                                <span>Account Bound</span>
                              </Badge>
                            ) : item.accountBound === false ? (
                              <Badge variant="outline" className="gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/30 h-4 py-0 px-1.5">
                                <Unlock className="h-2.5 w-2.5" />
                                <span>Tradeable</span>
                              </Badge>
                            ) : null}
                          </div>

                          {/* Item ID with 1-click copy */}
                          <div className="pt-1 flex items-center gap-1.5">
                            <button
                              onClick={() => copyToClipboard(item.itemId, item.itemId)}
                              className="group/btn flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
                              title="Click to copy Item ID"
                            >
                              <span className="truncate max-w-[170px]">{item.itemId}</span>
                              {copiedId === item.itemId ? (
                                <Check className="h-3 w-3 text-green-500 shrink-0" />
                              ) : (
                                <Copy className="h-3 w-3 opacity-60 group-hover/btn:opacity-100 shrink-0" />
                              )}
                            </button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* TAB: STOREFRONT */}
            <TabsContent value="storefront" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Storefront Showcase</h3>
                  <p className="text-sm text-muted-foreground">
                    Items displayed in {profile.username}'s personal shop showcase ({profile.storefront.length} items).
                  </p>
                </div>
              </div>

              {profile.storefront.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                  <Store className="mx-auto h-8 w-8 opacity-40 mb-2" />
                  <p>No items showcased in storefront.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {profile.storefront.map((item, idx) => {


                    return (
                      <div
                        key={`${item.itemId}-${idx}`}
                        className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card/60 p-2.5 transition-all hover:border-primary/50 hover:shadow-md"
                      >
                        <div className="relative flex aspect-square w-full items-center justify-center rounded-lg bg-muted/30 p-2 overflow-hidden">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-contain filter drop-shadow-sm transition-transform duration-200 group-hover:scale-110"
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLElement).style.opacity = "0.3";
                            }}
                          />
                          <Badge
                            variant="outline"
                            className="absolute top-1 left-1 px-1.5 py-0 text-[9px] font-bold uppercase tracking-wider bg-background/80 border shadow-2xs"
                          >
                            {item.rarity || "Common"}
                          </Badge>
                        </div>

                        <div className="mt-2 space-y-1">
                          <p className="line-clamp-1 text-xs font-semibold text-foreground" title={item.name}>
                            {item.name}
                          </p>
                          {item.category && (
                            <p className="text-[10px] text-muted-foreground capitalize">
                              {item.category}
                            </p>
                          )}

                          <div className="pt-1 flex items-center gap-1.5">
                            <button
                              onClick={() => copyToClipboard(item.itemId, `store-${item.itemId}-${idx}`)}
                              className="w-full inline-flex items-center justify-center gap-1 rounded bg-muted/60 hover:bg-muted py-1 px-1.5 text-[10px] font-mono font-medium text-foreground transition-colors"
                              title="Copy Item ID"
                            >
                              {copiedId === `store-${item.itemId}-${idx}` ? (
                                <>
                                  <Check className="h-2.5 w-2.5 text-green-500" />
                                  <span className="text-green-500 font-sans">Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-2.5 w-2.5 text-muted-foreground" />
                                  <span className="truncate">{item.itemId}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>


            {/* TAB 2: POSTS (MEDIA + TEXT-ONLY POSTS) */}
            <TabsContent value="posts" className="mt-6 space-y-4">
              {/* Posts Engagement Analytics Banner */}
              {profile.posts.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg border bg-card/60">
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground">Recent Posts</p>
                    <p className="text-base font-bold text-foreground mt-0.5">{profile.posts.length}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1">
                      <Heart className="h-3 w-3 text-red-500" />
                      <span>Total Likes</span>
                    </p>
                    <p className="text-base font-bold text-foreground mt-0.5">
                      {profile.posts.reduce((acc, p) => acc + (p.numLikes || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1">
                      <MessageCircle className="h-3 w-3 text-blue-500" />
                      <span>Total Comments</span>
                    </p>
                    <p className="text-base font-bold text-foreground mt-0.5">
                      {profile.posts.reduce((acc, p) => acc + (p.numComments || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1">
                      <Repeat2 className="h-3 w-3 text-green-500" />
                      <span>Total Reposts</span>
                    </p>
                    <p className="text-base font-bold text-foreground mt-0.5">
                      {profile.posts.reduce((acc, p) => acc + (p.numReposts || 0), 0).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Recent Posts</h3>
                  <p className="text-sm text-muted-foreground">
                    Public newsfeed posts, text updates, photos, and captions shared by {profile.username}.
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
                    <Card
                      key={post.postId}
                      className={`overflow-hidden border bg-card flex flex-col justify-between transition-shadow hover:shadow-md ${
                        !post.mediaUrl ? "border-l-4 border-l-primary/60 bg-gradient-to-br from-primary/5 via-card to-card" : ""
                      }`}
                    >
                      {/* Media Header (Image or Video) */}
                      {post.mediaUrl ? (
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
                              alt={post.text || "Highrise post"}
                              className="h-full w-full object-cover transition-transform hover:scale-105 duration-300"
                              loading="lazy"
                            />
                          )}
                        </div>
                      ) : (
                        /* Text Post Header Badge */
                        <div className="p-4 pb-0 flex items-center justify-between">
                          <Badge variant="secondary" className="gap-1 text-xs">
                            <Quote className="h-3 w-3 text-primary" />
                            <span>Text Post</span>
                          </Badge>
                          <span className="text-xs text-muted-foreground">{formatDate(post.createdAt)}</span>
                        </div>
                      )}

                      <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        {/* Caption / Text Body */}
                        {post.text ? (
                          <div className={!post.mediaUrl ? "py-2" : ""}>
                            <p
                              className={`leading-relaxed text-foreground whitespace-pre-wrap ${
                                !post.mediaUrl
                                  ? "text-base font-medium text-foreground/95"
                                  : "text-sm"
                              }`}
                            >
                              {post.text}
                            </p>
                          </div>
                        ) : !post.mediaUrl ? (
                          <p className="text-sm italic text-muted-foreground py-2">No text content</p>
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
                            {post.mediaUrl && <span>{formatDate(post.createdAt)}</span>}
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
              {/* Rooms Overview Banner */}
              {profile.rooms.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border bg-card/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Total Created Rooms:</span>
                    <Badge variant="secondary" className="font-bold text-xs">{profile.rooms.length}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Players Currently in Rooms:</span>
                    <Badge variant="outline" className="gap-1 text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>{profile.rooms.reduce((acc, r) => acc + (r.numConnected || 0), 0)} Online</span>
                    </Badge>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Owned Rooms</h3>
                  <p className="text-sm text-muted-foreground">
                    Rooms created by {profile.username} ({profile.rooms.length} found). Click ID or teleport to copy.
                  </p>
                </div>
              </div>

              {profile.rooms.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                  No created rooms found for this player.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {profile.rooms.map((room) => (
                    <Card key={room.roomId} className="overflow-hidden border bg-card flex flex-col justify-between hover:shadow-md transition-shadow">
                      {/* Room Banner / Thumbnail */}
                      {room.thumbnailUrl ? (
                        <div className="relative aspect-video w-full overflow-hidden bg-muted/40 border-b">
                          <img
                            src={room.thumbnailUrl}
                            alt={room.dispName}
                            className="h-full w-full object-cover transition-transform hover:scale-105 duration-300"
                            loading="lazy"
                          />
                          {room.category && (
                            <Badge variant="secondary" className="absolute top-2.5 left-2.5 capitalize text-[10px] bg-background/80 backdrop-blur-xs">
                              {room.category}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <div className="relative h-24 w-full bg-gradient-to-r from-muted/60 via-muted/30 to-muted/60 border-b flex items-center justify-center p-3">
                          <DoorOpen className="h-8 w-8 text-muted-foreground/50" />
                          {room.category && (
                            <Badge variant="secondary" className="absolute top-2.5 left-2.5 capitalize text-[10px] bg-background/80">
                              {room.category}
                            </Badge>
                          )}
                        </div>
                      )}

                      <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-semibold text-base text-foreground leading-snug line-clamp-1" title={room.dispName}>
                              {room.dispName}
                            </h4>
                            {room.numConnected > 0 ? (
                              <Badge variant="default" className="text-[10px] bg-emerald-600 text-white shrink-0">
                                {room.numConnected} / {room.maxCount || 50} Online
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground shrink-0">
                                Cap: {room.maxCount || 10}
                              </Badge>
                            )}
                          </div>

                          {room.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {room.description}
                            </p>
                          )}
                        </div>

                        {/* Actions & Room ID */}
                        <div className="pt-2 border-t flex flex-col gap-2">
                          <div className="flex items-center justify-between text-xs">
                            <button
                              onClick={() => copyToClipboard(room.roomId, `room-${room.roomId}`)}
                              className="group/id flex items-center gap-1 font-mono text-muted-foreground hover:text-foreground transition-colors"
                              title="Copy Room ID"
                            >
                              <span className="truncate max-w-[150px]">ID: {room.roomId}</span>
                              {copiedId === `room-${room.roomId}` ? (
                                <Check className="h-3 w-3 text-green-500 shrink-0" />
                              ) : (
                                <Copy className="h-3 w-3 shrink-0 opacity-70 group-hover/id:opacity-100" />
                              )}
                            </button>

                            <button
                              onClick={() => copyToClipboard(`:teleport ${room.roomId}`, `tp-${room.roomId}`)}
                              className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              title="Copy bot teleport command"
                            >
                              {copiedId === `tp-${room.roomId}` ? (
                                <>
                                  <Check className="h-3 w-3 text-green-500" />
                                  <span className="text-green-500">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>:teleport</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="pt-1 flex items-center justify-end">
                            <a
                              href={room.appLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
                              title="Open Room in Highrise App"
                            >
                              <span>Open in Highrise</span>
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
          
            {/* Tab 4: Account Specs & Deep Details */}
            <TabsContent value="specs" className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Card 1: Role & Privileges */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Crown className="h-4 w-4 text-amber-500" />
                      <span>Role & Privileges</span>
                    </CardTitle>
                    <CardDescription>
                      Official ranks, moderation, and verification status in Highrise
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Account Standing</span>
                      <span className="font-medium text-foreground">
                        {profile.isStaff
                          ? "👑 Highrise Staff"
                          : profile.isDesigner
                          ? "✨ Official Designer"
                          : profile.hasCreatureClub
                          ? "👾 Creature Club Member"
                          : "Standard Player"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Voice Chat (18+)</span>
                      <span className="font-medium text-foreground">
                        {profile.voiceEnabled ? "Verified (+18 ID Pass)" : "Disabled / Unverified"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Designer Profile</span>
                      <span className="font-medium text-foreground">
                        {profile.isDesigner ? "Enabled (Has Catalog Store)" : "None"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-muted-foreground">Crew Affiliation</span>
                      <span className="font-medium text-foreground">
                        {profile.crew ? profile.crew.name : "Independent (No Crew)"}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Card 2: Body & Scale */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="h-4 w-4 text-blue-500" />
                      <span>Body Scale & Dimensions</span>
                    </CardTitle>
                    <CardDescription>
                      Avatar skeleton scaling and character dimensions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Height Scale</span>
                      <span className="font-medium text-foreground">
                        {profile.bodyScale}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Humanoid Size Item</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {profile.bodyScaleItemId || "None (Default Scale)"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Total Outfit Items</span>
                      <span className="font-medium text-foreground">
                        {profile.outfit.length} pieces equipped
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-muted-foreground">Web3 / NFT Items</span>
                      <span className="font-medium text-foreground">
                        {profile.hasCreatureClub ? "Creature / HCC Equipped" : "Standard Items"}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Card 3: Color Palettes */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Palette className="h-4 w-4 text-pink-500" />
                      <span>Appearance Color Codes</span>
                    </CardTitle>
                    <CardDescription>
                      Hex color codes chosen for avatar features
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Skin Tone Hex</span>
                      <div className="flex items-center gap-2">
                        {profile.colorPalettes?.skin && (
                          <span
                            className="h-4 w-4 rounded-full border shadow-xs"
                            style={{ backgroundColor: profile.colorPalettes.skin }}
                          />
                        )}
                        <span className="font-mono text-xs">
                          {profile.colorPalettes?.skin || "Default Flesh"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Eye Color Hex</span>
                      <div className="flex items-center gap-2">
                        {profile.colorPalettes?.eyes && (
                          <span
                            className="h-4 w-4 rounded-full border shadow-xs"
                            style={{ backgroundColor: profile.colorPalettes.eyes }}
                          />
                        )}
                        <span className="font-mono text-xs">
                          {profile.colorPalettes?.eyes || "Default"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-muted-foreground">Active Room</span>
                      <span className="font-medium text-foreground">
                        {profile.activeRoom?.roomName || (profile.activeRoom ? "Active in a room" : "Not in a room")}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Card 4: Identifiers & Timestamps */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Hash className="h-4 w-4 text-emerald-500" />
                      <span>Identifiers & System Data</span>
                    </CardTitle>
                    <CardDescription>
                      Unique database IDs and activity timestamps
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Highrise User ID</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs text-muted-foreground">
                          {profile.userId}
                        </span>
                        <button
                          onClick={() => copyToClipboard(profile.userId, "spec-user-id")}
                          className="hover:text-foreground text-muted-foreground"
                          title="Copy User ID"
                        >
                          {copiedId === "spec-user-id" ? (
                            <Check className="h-3.5 w-3.5 text-green-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    {profile.discordId && (
                      <div className="flex items-center justify-between py-1 border-b">
                        <span className="text-muted-foreground">Discord User ID</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs text-muted-foreground">
                            {profile.discordId}
                          </span>
                          <button
                            onClick={() => copyToClipboard(profile.discordId!, "spec-discord-id")}
                            className="hover:text-foreground text-muted-foreground"
                            title="Copy Discord ID"
                          >
                            {copiedId === "spec-discord-id" ? (
                              <Check className="h-3.5 w-3.5 text-green-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
{profile.crew && (
                      <div className="flex items-center justify-between py-1 border-b">
                        <span className="text-muted-foreground">Crew</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-xs text-foreground">{profile.crew.name}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">({profile.crew.id})</span>
                          <button
                            onClick={() => copyToClipboard(profile.crew!.id, "spec-crew-id")}
                            className="hover:text-foreground text-muted-foreground"
                            title="Copy Crew ID"
                          >
                            {copiedId === "spec-crew-id" ? (
                              <Check className="h-3.5 w-3.5 text-green-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between py-1 border-b">
                      <span className="text-muted-foreground">Joined Highrise</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {profile.joinedAt || "N/A"}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between py-1">
                      <span className="text-muted-foreground">Country Code</span>
                      <span className="font-mono text-xs font-bold uppercase">
                        {profile.countryCode || "N/A"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
</Tabs>
        </div>
      )}

      <SiteFooter />
    </main>
  );
}
