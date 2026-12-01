import { createServerFn } from "@tanstack/react-start";

export type UserRoom = {
  roomId: string;
  name: string;
  thumbnailUrl: string | null;
  numConnected: number;
  maxCount: number;
};

export type UserRoomsResult = {
  username: string;
  rooms: UserRoom[];
} | null;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/** غرف لاعب: نجيب الـ user_id من صفحة بروفايله ثم GetUserRoomsRequest. يرجع null لو اللاعب غير موجود. */
export const fetchUserRooms = createServerFn({ method: "GET" })
  .validator((username: string) => username)
  .handler(async ({ data: username }): Promise<UserRoomsResult> => {
    const clean = username.trim().replace(/^@/, "");
    if (!/^[A-Za-z0-9_]{1,40}$/.test(clean)) return null;

    const res = await fetch(`https://highrise.game/profile/${encodeURIComponent(clean)}`, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Highrise returned status ${res.status}`);

    const html = await res.text();
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/);
    if (!match?.[1]) throw new Error("Unable to parse profile data from page");
    const profile = JSON.parse(match[1])?.props?.pageProps?.profile;
    if (!profile?.user_id) return null;

    const roomsRes = await fetch("https://highrise.game/web/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": UA,
        Origin: "https://highrise.game",
        Referer: "https://highrise.game/",
      },
      body: JSON.stringify({ _type: "GetUserRoomsRequest", user_id: profile.user_id }),
    });
    if (!roomsRes.ok) throw new Error(`Highrise rooms returned status ${roomsRes.status}`);
    const json = await roomsRes.json();

    const rooms: UserRoom[] = (Array.isArray(json?.rooms) ? json.rooms : [])
      .filter((r: any) => typeof r?.room_id === "string" && /^[a-f0-9]{24}$/i.test(r.room_id))
      .map((r: any) => {
        const raw = String(r.name || "Room");
        const media = typeof r.media_url === "string" && r.media_url !== "None" ? r.media_url : null;
        return {
          roomId: r.room_id.toLowerCase(),
          name: raw.replace(/<#[0-9a-fA-F]{6}>/g, "").trim() || raw,
          thumbnailUrl: media,
          numConnected: Number(r.current_count) || 0,
          maxCount: Number(r.max_count) || 0,
        };
      });

    return { username: String(profile.username || clean), rooms };
  });
