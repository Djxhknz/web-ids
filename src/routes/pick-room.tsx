import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { DoorOpen, Loader2, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SiteFooter } from "@/components/SiteFooter";
import { usePickRequest } from "@/hooks/use-pick-request";
import { sendPick } from "@/lib/pick";
import { fetchUserRooms, type UserRoomsResult } from "@/lib/rooms";

/**
 * اختيار غرفة للوحات الخارجية (Botsys).
 * ?pick=room&return=…&state=…[&mode=popup][&user=الاسم][&lock=1]
 *  - user: اسم صاحب الغرفة ينقرأ تلقائياً. lock=1: الاسم ثابت ولا يمكن تغييره (للمستخدم العادي).
 *  - بدون lock: يظهر مربع بحث ليكتب الموظف اسم المستخدم.
 */
export const Route = createFileRoute("/pick-room")({
  head: () => ({ meta: [{ title: "Pick a room — Highrise IDs" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    user: typeof search["user"] === "string" ? (search["user"] as string) : undefined,
    lock: search["lock"] === "1" || search["lock"] === 1 ? "1" : undefined,
  }),
  loaderDeps: ({ search: { user } }) => ({ user }),
  loader: async ({ deps: { user } }): Promise<{ result: UserRoomsResult; error: boolean; searched: string }> => {
    const searched = (user ?? "").trim().replace(/^@/, "");
    if (!searched) return { result: null, error: false, searched };
    try {
      return { result: await fetchUserRooms({ data: searched }), error: false, searched };
    } catch {
      return { result: null, error: true, searched };
    }
  },
  component: PickRoomPage,
});

function PickRoomPage() {
  const { result, error, searched } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const isLoading = useRouterState().isLoading;
  const pick = usePickRequest("room");
  const locked = search.lock === "1" && !!search.user;
  const [input, setInput] = useState(search.user ?? "");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = input.trim().replace(/^@/, "");
    if (!name) return;
    navigate({ to: "/pick-room", search: { user: name, lock: undefined } });
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Pick a room — اختر الغرفة</h1>
      <p className="mt-2 text-muted-foreground">
        {pick
          ? "اضغط «اختيار» على الغرفة وسيتم إرجاعك للوحة مع تعبئة الغرفة تلقائياً."
          : "افتح هذه الصفحة من لوحة Botsys لاختيار غرفة. يمكنك هنا فقط عرض الغرف ونسخ معرّفاتها."}
      </p>

      {locked ? (
        <p className="mt-6 text-lg font-semibold" dir="ltr">
          @{searched}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اسم المستخدم — e.g. VECTOR000"
              className="pl-9 h-11 text-base"
              autoComplete="off"
            />
          </div>
          <Button type="submit" disabled={isLoading || !input.trim()} className="h-11 px-6">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "عرض الغرف"}
          </Button>
        </form>
      )}

      {isLoading && <p className="mt-6 text-sm text-muted-foreground">جارٍ التحميل…</p>}
      {!isLoading && error && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          تعذّر جلب الغرف من Highrise حالياً. أعد المحاولة بعد قليل.
        </p>
      )}
      {!isLoading && !error && searched && !result && (
        <p className="mt-6 text-sm text-muted-foreground">لم يتم العثور على لاعب بهذا الاسم.</p>
      )}
      {!isLoading && result && result.rooms.length === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">@{result.username} لا يملك غرفاً.</p>
      )}

      {!isLoading && result && result.rooms.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {result.rooms.map((room) => (
            <Card key={room.roomId} className="overflow-hidden flex flex-col">
              {room.thumbnailUrl ? (
                <img src={room.thumbnailUrl} alt={room.name} loading="lazy" className="aspect-video w-full object-cover border-b" />
              ) : (
                <div className="flex h-24 items-center justify-center border-b bg-muted/40">
                  <DoorOpen className="h-8 w-8 text-muted-foreground/50" />
                </div>
              )}
              <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="line-clamp-1 font-semibold" title={room.name}>{room.name}</h2>
                  <Badge variant="outline" className="shrink-0 gap-1 text-[10px]">
                    <Users className="h-3 w-3" />
                    {room.numConnected}/{room.maxCount || "—"}
                  </Badge>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground break-all" dir="ltr">{room.roomId}</p>
                {pick && (
                  <Button
                    type="button"
                    onClick={() => sendPick(pick, { id: room.roomId, name: room.name }, { user: result.username })}
                  >
                    اختيار
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <SiteFooter />
    </main>
  );
}
