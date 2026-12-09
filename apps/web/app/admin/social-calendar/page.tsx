import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { prisma } from "@repo/db";
import { zernioPlatformLabel } from "@peanutsquare/plugin-zernio/platforms";

import { Button } from "@/components/ui/button";
import { getZernioApiKeySource, loadZernioSettings } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { asStatus, parseTargets, STATUS_CLASS, STATUS_LABEL } from "@/modules/social-calendar/social-post-service";
import { addDaysYmd, formatInTz, wallTimeToDate, weekdayMon0, ymdInTz } from "@/modules/social-calendar/tz";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function SocialCalendarPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "social_calendar", "view")) redirect("/admin");
  const canCreate = contextHasPermission(ctx, "social_calendar", "create");
  const sp = (await props.searchParams) ?? {};
  const [settings, keySource] = await Promise.all([loadZernioSettings(), getZernioApiKeySource()]);
  const tz = settings.timezone;

  const view = sp.view === "week" ? "week" : "month";
  const today = ymdInTz(new Date(), tz);
  const anchor = typeof sp.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;

  let start: string;
  let days: number;
  let prev: string;
  let next: string;
  let heading: string;
  if (view === "week") {
    start = addDaysYmd(anchor, -weekdayMon0(anchor));
    days = 7;
    prev = addDaysYmd(start, -7);
    next = addDaysYmd(start, 7);
    heading = `Week of ${formatInTz(new Date(`${start}T12:00:00Z`), "UTC", { day: "numeric", month: "short", year: "numeric" })}`;
  } else {
    const first = `${anchor.slice(0, 7)}-01`;
    start = addDaysYmd(first, -weekdayMon0(first));
    const [y, m] = anchor.split("-").map(Number) as [number, number];
    const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const lastShown = addDaysYmd(nextMonth, -1);
    days = Math.ceil((weekdayMon0(first) + Number(lastShown.slice(8))) / 7) * 7;
    prev = addDaysYmd(first, -1).slice(0, 8) + "01";
    next = nextMonth;
    heading = formatInTz(new Date(`${first}T12:00:00Z`), "UTC", { month: "long", year: "numeric" });
  }
  const end = addDaysYmd(start, days);
  const from = wallTimeToDate(`${start}T00:00`, tz) ?? new Date();
  const to = wallTimeToDate(`${end}T00:00`, tz) ?? new Date();

  const [posts, unscheduled, waiting] = await Promise.all([
    prisma.socialPost.findMany({
      where: { scheduledFor: { gte: from, lt: to } },
      orderBy: { scheduledFor: "asc" },
      select: { id: true, title: true, content: true, status: true, scheduledFor: true, targets: true },
    }),
    prisma.socialPost.findMany({
      where: { scheduledFor: null },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: { id: true, title: true, content: true, status: true },
    }),
    prisma.socialPost.count({ where: { status: "PENDING_APPROVAL" } }),
  ]);

  const byDay = new Map<string, typeof posts>();
  for (const p of posts) {
    if (!p.scheduledFor) continue;
    const k = ymdInTz(p.scheduledFor, tz);
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  const cells = Array.from({ length: days }, (_, i) => addDaysYmd(start, i));
  const q = (o: Record<string, string>) => `/admin/social-calendar?${new URLSearchParams({ view, d: anchor, ...o })}`;
  const ready = settings.enabled && keySource !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Social calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft, approve and schedule posts to your <Link href="/admin/accounts" className="underline">connected channels</Link>. Times are in {tz}.
            {settings.requireApproval ? " Posts need approval before they go to Zernio." : ""}
          </p>
        </div>
        {canCreate ? (
          <Button asChild>
            <Link href="/admin/social-calendar/new">
              <Plus className="mr-1 h-4 w-4" /> New post
            </Link>
          </Button>
        ) : null}
      </div>

      {!ready ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You can write drafts now, but scheduling needs the Zernio plugin turned on with an API key.{" "}
          <Link href="/admin/zernio" className="font-medium underline">Plugin settings</Link>
        </p>
      ) : null}
      {sp.deleted ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Post deleted.</p> : null}
      {waiting ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {waiting} post{waiting === 1 ? "" : "s"} waiting for approval.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={q({ d: prev })} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={q({ d: today })}>Today</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={q({ d: next })} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </Button>
        <h2 className="ml-2 text-lg font-semibold">{heading}</h2>
        <div className="ml-auto flex rounded-md border p-0.5 text-sm">
          {(["month", "week"] as const).map((v) => (
            <Link key={v} href={q({ view: v })} className={cn("rounded px-3 py-1 capitalize", view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
              {v}
            </Link>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border">
          {WEEKDAYS.map((d) => (
            <div key={d} className="bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
              {d}
            </div>
          ))}
          {cells.map((day) => {
            const items = byDay.get(day) ?? [];
            const outside = view === "month" && day.slice(0, 7) !== anchor.slice(0, 7);
            return (
              <div key={day} className={cn("bg-card p-1.5", view === "week" ? "min-h-[320px]" : "min-h-[110px]", outside && "bg-muted/40")}>
                <div className="flex items-center justify-between">
                  <span className={cn("text-xs", day === today ? "rounded bg-primary px-1.5 font-semibold text-primary-foreground" : "text-muted-foreground")}>
                    {Number(day.slice(8))}
                  </span>
                  {canCreate ? (
                    <Link href={`/admin/social-calendar/new?date=${day}`} className="text-xs text-muted-foreground hover:text-foreground" aria-label={`New post on ${day}`}>
                      +
                    </Link>
                  ) : null}
                </div>
                <ul className="mt-1 space-y-1">
                  {items.map((p) => {
                    const st = asStatus(p.status);
                    const channels = [...new Set(parseTargets(p.targets).map((t) => zernioPlatformLabel(t.platform).split(" (")[0]))];
                    return (
                      <li key={p.id}>
                        <Link href={`/admin/social-calendar/${p.id}`} className={cn("block rounded px-1.5 py-1 text-[11px] leading-tight", STATUS_CLASS[st])} title={STATUS_LABEL[st]}>
                          <span className="font-medium">{p.scheduledFor ? formatInTz(p.scheduledFor, tz, { hour: "2-digit", minute: "2-digit", hour12: false }) : ""}</span>{" "}
                          {(p.title || p.content).slice(0, view === "week" ? 120 : 40)}
                          {channels.length ? <span className="block opacity-75">{channels.join(", ")}</span> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(STATUS_LABEL).map(([k, label]) => (
          <span key={k} className={cn("rounded px-2 py-0.5", STATUS_CLASS[asStatus(k)])}>
            {label}
          </span>
        ))}
      </div>

      {unscheduled.length ? (
        <section className="space-y-2">
          <h2 className="font-semibold">Drafts without a date</h2>
          <ul className="divide-y rounded-lg border">
            {unscheduled.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <Link href={`/admin/social-calendar/${p.id}`} className="truncate hover:underline">
                  {(p.title || p.content).slice(0, 90) || "(empty)"}
                </Link>
                <span className={cn("shrink-0 rounded px-2 py-0.5 text-xs", STATUS_CLASS[asStatus(p.status)])}>{STATUS_LABEL[asStatus(p.status)]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
