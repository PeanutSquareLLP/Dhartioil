"use client";

import { useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Clock,
  ExternalLink,
  FileText,
  Lightbulb,
  ListChecks,
  Megaphone,
  MousePointerClick,
  Percent,
  RefreshCw,
  Search,
  Settings,
  UserPlus,
  Users,
  Eye,
  Target,
  type LucideIcon,
} from "lucide-react";

import type { GaData, GscData, InsightsPayload, Metric, PaidData, SourceResult, Suggestion } from "../types";

const TABS = ["Overview", "Search", "AI answers", "Behaviour", "Social & paid", "Blog posts", "Optimise"] as const;
type Tab = (typeof TABS)[number];

const fmt = (n: number, d = 0) => n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (n: number, d = 1) => `${(n * 100).toFixed(d)}%`;
const inr = (n: number) => `₹${fmt(n)}`;
const dur = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m}m ${r}s` : `${r}s`;
};
const dateLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortPath = (u: string) => {
  try {
    return /^https?:/i.test(u) ? new URL(u).pathname || "/" : u;
  } catch {
    return u;
  }
};

/* ---------------- small building blocks ---------------- */

function Spark({ data, color = "#6366f1", bars = false, height = 34 }: { data?: number[]; color?: string; bars?: boolean; height?: number }) {
  if (!data || data.length < 2 || data.every((v) => v === 0)) return <div style={{ height }} className="w-[76px]" />;
  const w = 76;
  const max = Math.max(...data);
  const min = bars ? 0 : Math.min(...data);
  const span = max - min || 1;
  if (bars) {
    const bw = w / data.length;
    return (
      <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} aria-hidden="true">
        {data.map((v, i) => {
          const h = Math.max(1, ((v - min) / span) * (height - 2));
          return <rect key={i} x={i * bw + bw * 0.15} y={height - h} width={bw * 0.7} height={h} rx={1} fill={color} opacity={0.85} />;
        })}
      </svg>
    );
  }
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - 2 - ((v - min) / span) * (height - 4)}`).join(" ");
  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Change({ m, invert = false, abs = false }: { m: Metric; invert?: boolean; abs?: boolean }) {
  if (!m.previous) return <span className="text-xs text-muted-foreground">no prior data</span>;
  const diff = abs ? m.current - m.previous : (m.current - m.previous) / Math.abs(m.previous);
  if (!Number.isFinite(diff)) return null;
  const good = invert ? diff < 0 : diff > 0;
  const Icon = diff >= 0 ? ArrowUp : ArrowDown;
  const label = abs ? Math.abs(diff).toFixed(1) : `${Math.abs(diff * 100).toFixed(1)}%`;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${diff === 0 ? "text-muted-foreground" : good ? "text-emerald-600" : "text-red-600"}`}>
      <Icon className="size-3" />
      {label}
    </span>
  );
}

const TONES: Record<string, { bg: string; fg: string; line: string }> = {
  blue: { bg: "bg-blue-50", fg: "text-blue-600", line: "#3b82f6" },
  violet: { bg: "bg-violet-50", fg: "text-violet-600", line: "#8b5cf6" },
  green: { bg: "bg-emerald-50", fg: "text-emerald-600", line: "#10b981" },
  orange: { bg: "bg-orange-50", fg: "text-orange-600", line: "#f97316" },
  rose: { bg: "bg-rose-50", fg: "text-rose-600", line: "#f43f5e" },
  indigo: { bg: "bg-indigo-50", fg: "text-indigo-600", line: "#6366f1" },
  amber: { bg: "bg-amber-50", fg: "text-amber-600", line: "#f59e0b" },
};

function Kpi({
  icon: Icon,
  label,
  value,
  m,
  tone = "indigo",
  invert,
  abs,
  bars,
  note,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  m?: Metric;
  tone?: keyof typeof TONES;
  invert?: boolean;
  abs?: boolean;
  bars?: boolean;
  note?: string;
}) {
  const t = TONES[tone]!;
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-center gap-2">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${t.bg} ${t.fg}`}>
          <Icon className="size-4" />
        </span>
        <span className="line-clamp-2 text-xs font-medium leading-tight text-foreground/80">{label}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <div className="min-w-0">
          <div className="whitespace-nowrap text-xl font-semibold tabular-nums tracking-tight 2xl:text-2xl">{value}</div>
          {m ? <Change m={m} invert={invert} abs={abs} /> : note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
        </div>
        {m ? <Spark data={m.series} color={t.line} bars={bars} /> : null}
      </div>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  sub,
  action,
  children,
  className = "",
}: {
  icon?: LucideIcon;
  title: string;
  sub?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border bg-card p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon ? (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Icon className="size-4" />
            </span>
          ) : null}
          <div>
            <h2 className="font-semibold leading-tight">{title}</h2>
            {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function SourceState<T>({ name, src, children }: { name: string; src: SourceResult<T>; children: (d: T) => ReactNode }) {
  if (src.status === "ok") return <>{children(src.data)}</>;
  if (src.status === "missing")
    return (
      <div className="rounded-lg border border-dashed bg-muted/40 p-4 text-sm">
        <p className="font-medium">{name} isn&apos;t connected.</p>
        <p className="mt-1 text-muted-foreground">Missing: {src.missing.join(", ")}.</p>
      </div>
    );
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p className="font-medium">{name} couldn&apos;t be loaded.</p>
      {src.hint ? <p className="mt-1">{src.hint}</p> : null}
      <p className="mt-1 break-words font-mono text-xs opacity-75">{src.message}</p>
    </div>
  );
}

function Table({ head, rows, empty = "No data in this period.", align }: { head: string[]; rows: ReactNode[][]; empty?: string; align?: ("l" | "r")[] }) {
  if (!rows.length) return <p className="py-3 text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            {head.map((h, i) => (
              <th key={h} className={`px-1.5 py-2 font-medium ${(align?.[i] ?? (i === 0 ? "l" : "r")) === "l" ? "text-left" : "text-right"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b last:border-0">
              {r.map((c, j) => (
                <td key={j} className={`px-1.5 py-2 tabular-nums ${(align?.[j] ?? (j === 0 ? "l" : "r")) === "l" ? "max-w-[180px] truncate text-left" : "text-right"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const linkCls = "text-indigo-600 hover:underline";

/* ---------------- sections ---------------- */

function KpiRow({ p }: { p: InsightsPayload }) {
  const ga = p.ga.status === "ok" ? p.ga.data : null;
  const dash = "—";
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-7">
      <Kpi icon={Users} tone="blue" label="Users" value={ga ? fmt(ga.totals.activeUsers.current) : dash} m={ga?.totals.activeUsers} note={!ga ? (p.ga.status === "error" ? "GA4 error, see below" : "GA4 not connected") : undefined} />
      <Kpi icon={Activity} tone="violet" label="Sessions" value={ga ? fmt(ga.totals.sessions.current) : dash} m={ga?.totals.sessions} />
      <Kpi icon={Percent} tone="green" label="Engagement rate" value={ga ? pct(ga.totals.engagementRate.current) : dash} m={ga?.totals.engagementRate} />
      <Kpi icon={Clock} tone="orange" label="Avg. session" value={ga ? dur(ga.totals.avgSessionDuration.current) : dash} m={ga?.totals.avgSessionDuration} />
      <Kpi icon={UserPlus} tone="rose" label="Trial sign-ups" value={ga ? fmt(ga.trials.current) : dash} m={ga?.trials} />
      <Kpi icon={Target} tone="indigo" label="Leads" value={ga ? fmt(ga.leads.current) : dash} m={ga?.leads} />
      <Kpi icon={FileText} tone="violet" label="Form submissions" value={fmt(p.formSubmissions.current)} m={p.formSubmissions} bars />
    </div>
  );
}

function GscCard({ p, full = false }: { p: InsightsPayload; full?: boolean }) {
  const link = p.siteUrl ? `https://search.google.com/search-console/performance/search-analytics` : undefined;
  return (
    <Card
      icon={Search}
      title="Google Search Console"
      sub={p.gsc.status === "ok" ? `Performance from Google Search · ${dateLabel(p.gsc.data.window.start)} – ${dateLabel(p.gsc.data.window.end)}` : "Performance from Google Search"}
      action={
        link ? (
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted">
            View on Google <ExternalLink className="size-3" />
          </a>
        ) : null
      }
    >
      <SourceState name="Search Console" src={p.gsc}>
        {(g: GscData) => (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi icon={MousePointerClick} tone="blue" label="Clicks" value={fmt(g.totals.clicks.current)} m={g.totals.clicks} bars />
              <Kpi icon={Eye} tone="violet" label="Impressions" value={fmt(g.totals.impressions.current)} m={g.totals.impressions} bars />
              <Kpi icon={Percent} tone="green" label="CTR" value={pct(g.totals.ctr.current)} m={g.totals.ctr} bars />
              <Kpi icon={Target} tone="orange" label="Avg. position" value={g.totals.position.current ? g.totals.position.current.toFixed(1) : "—"} m={g.totals.position} invert abs bars />
            </div>
            <div className={`grid gap-5 ${full ? "lg:grid-cols-2" : "2xl:grid-cols-2"}`}>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Top queries</h3>
                <Table
                  head={["#", "Query", "Clicks", "Impr.", "CTR", "Position"]}
                  align={["l", "l", "r", "r", "r", "r"]}
                  rows={g.queries.slice(0, full ? 50 : 5).map((q, i) => [i + 1, <span className="text-indigo-700">{q.key}</span>, fmt(q.clicks), fmt(q.impressions), pct(q.ctr), q.position.toFixed(1)])}
                />
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Top pages</h3>
                <Table
                  head={["#", "Page", "Clicks", "Impr.", "CTR", "Position"]}
                  align={["l", "l", "r", "r", "r", "r"]}
                  rows={g.pages.slice(0, full ? 50 : 5).map((q, i) => [
                    i + 1,
                    <a href={q.key} target="_blank" rel="noreferrer" className={linkCls} title={q.key}>
                      {shortPath(q.key)}
                    </a>,
                    fmt(q.clicks),
                    fmt(q.impressions),
                    pct(q.ctr),
                    q.position.toFixed(1),
                  ])}
                />
              </div>
            </div>
          </div>
        )}
      </SourceState>
    </Card>
  );
}

function AiCard({ p }: { p: InsightsPayload }) {
  return (
    <Card icon={Bot} title="AI answers" sub="Visits referred by AI assistants (GA4 session source)">
      <SourceState name="Google Analytics" src={p.ga}>
        {(g: GaData) => {
          const engaged = g.aiReferrals.reduce((s, r) => s + r.engaged, 0);
          const conv = g.aiReferrals.reduce((s, r) => s + r.keyEvents, 0);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Kpi icon={Bot} tone="indigo" label="AI referral sessions" value={fmt(g.aiTotal.current)} m={g.aiTotal} />
                <Kpi icon={Target} tone="violet" label="Key events from AI" value={fmt(conv)} note={g.aiTotal.current ? `${pct(engaged / g.aiTotal.current, 0)} engaged` : undefined} />
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Top AI sources</h3>
                <Table
                  head={["#", "Source", "Sessions", "Key events", "Trend"]}
                  align={["l", "l", "r", "r", "r"]}
                  empty="No visits from ChatGPT, Perplexity, Gemini, Claude, Copilot or other assistants in this period."
                  rows={g.aiReferrals.map((r, i) => [i + 1, r.source, fmt(r.sessions), fmt(r.keyEvents), <Change m={{ current: r.sessions, previous: r.previous }} />])}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Only clicks from an assistant to the site can be measured. Mentions without a click aren&apos;t visible to GA4 and aren&apos;t shown.
              </p>
            </div>
          );
        }}
      </SourceState>
    </Card>
  );
}

function BehaviourCard({ p }: { p: InsightsPayload }) {
  return (
    <Card icon={Activity} title="Behaviour" sub="How visitors use the site">
      <SourceState name="Google Analytics" src={p.ga}>
        {(g: GaData) => {
          const f = g.funnel;
          const top = f[0]?.users || 0;
          const colors = ["bg-blue-200", "bg-violet-200", "bg-emerald-200", "bg-amber-200"];
          return (
            <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
              <div className="grid grid-cols-3 gap-3">
                <Kpi icon={ArrowDown} tone="rose" label="Bounce rate" value={pct(g.totals.bounceRate.current)} m={g.totals.bounceRate} invert />
                <Kpi icon={FileText} tone="blue" label="Pages / session" value={g.totals.pagesPerSession.current.toFixed(1)} m={g.totals.pagesPerSession} />
                <Kpi icon={Clock} tone="orange" label="Avg. session" value={dur(g.totals.avgSessionDuration.current)} m={g.totals.avgSessionDuration} />
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">
                  Conversion funnel{" "}
                  <span className="font-normal text-muted-foreground">
                    (users, {p.days ? `last ${p.days} days` : `${dateLabel(p.window.start)} – ${dateLabel(p.window.end)}`})
                  </span>
                </h3>
                <div className="flex items-stretch gap-2">
                  {f.map((s, i) => (
                    <div key={s.step} className="flex flex-1 items-center gap-2">
                      <div className="flex-1 rounded-xl border p-3">
                        <div className="text-xs text-muted-foreground">{s.step}</div>
                        <div className="text-xl font-semibold tabular-nums">{fmt(s.users)}</div>
                        <div className={`mt-2 rounded-md py-1 text-center text-xs font-medium ${colors[i] ?? "bg-muted"}`}>
                          {top ? pct(s.users / top, 1) : "—"}
                        </div>
                      </div>
                      {i < f.length - 1 ? <ArrowRight className="size-4 shrink-0 text-muted-foreground" /> : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        }}
      </SourceState>
    </Card>
  );
}

function BehaviourDetail({ p }: { p: InsightsPayload }) {
  return (
    <SourceState name="Google Analytics" src={p.ga}>
      {(g: GaData) => (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Landing pages" sub="Where sessions start">
            <Table
              head={["Page", "Sessions", "Engaged", "Bounce", "Key events"]}
              rows={g.landingPages.slice(0, 20).map((l) => [l.path, fmt(l.sessions), pct(l.engagementRate, 0), pct(l.bounceRate, 0), fmt(l.keyEvents)])}
            />
          </Card>
          <Card title="Most viewed pages">
            <Table head={["Page", "Views", "Users", "Avg. time"]} rows={g.topPages.slice(0, 20).map((l) => [l.path, fmt(l.views), fmt(l.users), dur(l.avgTime)])} />
          </Card>
          <Card title="Devices">
            <Table head={["Device", "Sessions"]} rows={g.devices.map((d) => [d.device, fmt(d.sessions)])} />
          </Card>
          <Card title="Key events" sub={g.excludedTestWindow ? "Configured test hours are excluded" : undefined}>
            <Table head={["Event", "This period", "Previous"]} rows={g.keyEvents.map((e) => [e.name, fmt(e.current), fmt(e.previous)])} empty="None of the configured events fired in this period." />
          </Card>
        </div>
      )}
    </SourceState>
  );
}

function SocialPaidCard({ p, full = false }: { p: InsightsPayload; full?: boolean }) {
  return (
    <Card icon={Megaphone} title="Social & paid" sub="Campaign traffic (UTM) and Meta ads">
      <div className="space-y-5">
        <SourceState name="Meta ads sheet" src={p.paid}>
          {(d: PaidData) => (
            <div className="space-y-4">
              <div className={`grid grid-cols-2 gap-3 ${full ? "lg:grid-cols-4" : ""}`}>
                <Kpi icon={Megaphone} tone="blue" label="Meta spend" value={inr(d.range.spend)} m={{ current: d.range.spend, previous: d.previous.spend, series: d.series.spend }} invert />
                <Kpi icon={Target} tone="violet" label="Lead-form leads" value={fmt(d.range.leads)} m={{ current: d.range.leads, previous: d.previous.leads, series: d.series.leads }} bars />
                <Kpi
                  icon={Percent}
                  tone="green"
                  label="Cost per lead"
                  value={d.range.cpl != null ? inr(d.range.cpl) : "—"}
                  m={d.range.cpl != null && d.previous.cpl != null ? { current: d.range.cpl, previous: d.previous.cpl } : undefined}
                  invert
                  note={d.benchmark > 0 ? `benchmark ${inr(d.benchmark)}` : undefined}
                />
                <Kpi icon={UserPlus} tone="orange" label="Pixel StartTrial" value={fmt(d.range.startTrial)} note={`${d.daysWithData} days with data`} />
              </div>
              <Table
                head={full ? ["Campaign", "Status", "Spend", "Leads", "CPL"] : ["Campaign", "Spend", "Leads", "CPL"]}
                align={full ? ["l", "l", "r", "r", "r"] : ["l", "r", "r", "r"]}
                empty="No campaigns in the sheet."
                rows={d.campaigns
                  .slice(0, full ? 50 : 5)
                  .map((c) =>
                    full
                      ? [c.name, c.status || "—", inr(c.spend), fmt(c.leads), c.cpl != null ? inr(c.cpl) : "—"]
                      : [c.name, inr(c.spend), fmt(c.leads), c.cpl != null ? inr(c.cpl) : "—"],
                  )}
              />
            </div>
          )}
        </SourceState>
        {full ? <SourceState name="Google Analytics" src={p.ga}>
          {(g: GaData) => (
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <h3 className="mb-1 text-sm font-semibold">UTM campaigns</h3>
                <Table
                  head={["Source / medium", "Campaign", "Sessions", "Key events"]}
                  align={["l", "l", "r", "r"]}
                  empty="No tagged (UTM) visits in this period."
                  rows={g.utm.slice(0, full ? 30 : 5).map((u) => [`${u.source} / ${u.medium}`, u.campaign, fmt(u.sessions), fmt(u.keyEvents)])}
                />
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Channels</h3>
                <Table head={["Channel", "Sessions", "Key events"]} rows={g.channels.slice(0, 20).map((c) => [c.channel, fmt(c.sessions), fmt(c.keyEvents)])} />
              </div>
            </div>
          )}
        </SourceState> : (
          p.ga.status === "ok" && p.ga.data.utm.length ? (
            <p className="text-xs text-muted-foreground">
              {fmt(p.ga.data.utm.reduce((s, u) => s + u.sessions, 0))}{" "}tagged (UTM) sessions this period. See the Social &amp; paid tab for sources and channels.
            </p>
          ) : null
        )}
      </div>
    </Card>
  );
}

function BlogCard({ p, full = false }: { p: InsightsPayload; full?: boolean }) {
  const rows = [...p.blog].sort((a, b) => (b.views ?? b.pageClicks) - (a.views ?? a.pageClicks));
  return (
    <Card icon={FileText} title="Blog posts" sub="Published posts by views">
      <Table
        head={full ? ["#", "Post", "Views", "Avg. time", "Sessions", "Key events", "Clicks", "Impr.", "Keyword pos."] : ["#", "Post", "Views", "Key events"]}
        align={full ? ["l", "l", "r", "r", "r", "r", "r", "r", "r"] : ["l", "l", "r", "r"]}
        empty="No published posts."
        rows={rows.slice(0, full ? 200 : 5).map((b, i) => {
          const post = [
            i + 1,
            <a href={b.url} target="_blank" rel="noreferrer" className={linkCls} title={b.title}>
              {b.title}
            </a>,
            b.views == null ? "—" : fmt(b.views),
          ];
          const base = full ? [...post, b.avgTime == null ? "—" : dur(b.avgTime)] : post;
          return full
            ? [...base, b.sessions == null ? "—" : fmt(b.sessions), b.keyEvents == null ? "—" : fmt(b.keyEvents), fmt(b.pageClicks), fmt(b.pageImpressions), b.kwPosition == null ? "—" : b.kwPosition.toFixed(1)]
            : [...base, b.keyEvents == null ? "—" : fmt(b.keyEvents)];
        })}
      />
    </Card>
  );
}

const SEV: Record<Suggestion["severity"], string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-sky-50 text-sky-700 ring-sky-200",
};

function OptimiseCard({ p, full = false }: { p: InsightsPayload; full?: boolean }) {
  const list = full ? p.suggestions : p.suggestions.slice(0, 4);
  return (
    <Card icon={Lightbulb} title="Optimise" sub="Recommendations from this site's own data">
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing to fix based on the data available.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((s, i) => (
            <li key={i} className="rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 text-indigo-600" />
                <span className="text-sm font-medium">{s.title}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ring-1 ${SEV[s.severity]}`}>{s.severity}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">{s.area}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{s.text}</p>
              {full && s.items?.length ? (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
                  {s.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {full ? <p className="mt-3 text-xs text-muted-foreground">Page speed isn&apos;t measured by these sources, so slow-page checks aren&apos;t shown.</p> : null}
    </Card>
  );
}

/* ---------------- page ---------------- */

function rangeQuery(p: InsightsPayload, refresh = false) {
  const q = p.days == null ? `from=${p.window.start}&to=${p.window.end}` : `days=${p.days}`;
  return refresh ? `${q}&refresh=1` : q;
}

export function InsightsDashboard({
  payload: p,
  basePath = "/admin/insights",
  settingsHref,
  rangePicker,
  aiPanel,
  initialTab,
}: {
  payload: InsightsPayload;
  basePath?: string;
  settingsHref?: string;
  rangePicker?: ReactNode;
  /** Optional AI visibility panel (ai-visibility plugin), shown above the GA4 AI-referral card in the "AI answers" tab. */
  aiPanel?: ReactNode;
  /** "ai" opens the AI answers tab. */
  initialTab?: "ai" | null;
}) {
  const [tab, setTab] = useState<Tab>(initialTab === "ai" ? "AI answers" : "Overview");
  const tabQuery = tab === "AI answers" ? "&tab=ai" : "";
  const href = (q: string) => `${basePath}?${q}${tabQuery}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Site insights</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track {p.siteName ? `${p.siteName}'s` : "your"} website performance, audience behaviour and growth opportunities.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-card p-0.5">
            {([7, 28, 90] as const).map((d) => (
              <a key={d} href={href(`days=${d}`)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${p.days === d ? "bg-indigo-600 text-white" : "hover:bg-muted"}`}>
                {d}d
              </a>
            ))}
          </div>
          {rangePicker}
          <a href={href(`${rangeQuery(p, true)}`)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            <RefreshCw className="size-4" /> Refresh
          </a>
          {settingsHref ? (
            <a href={settingsHref} className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-sm hover:bg-muted" title="Plugin settings">
              <Settings className="size-4" />
            </a>
          ) : null}
        </div>
      </div>

      {p.fixture ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Example data (INSIGHTS_FIXTURE=1, development only). These numbers are made up.
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-1 rounded-xl border bg-card p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium ${tab === t ? "bg-indigo-600 text-white" : "text-foreground/80 hover:bg-muted"}`}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === "Overview" ? (
        <div className="space-y-5">
          <KpiRow p={p} />
          <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
            <GscCard p={p} />
            <AiCard p={p} />
          </div>
          <BehaviourCard p={p} />
          <div className="grid gap-5 xl:grid-cols-2 2xl:grid-cols-3">
            <SocialPaidCard p={p} />
            <BlogCard p={p} />
            <OptimiseCard p={p} />
          </div>
        </div>
      ) : null}
      {tab === "Search" ? <GscCard p={p} full /> : null}
      {tab === "AI answers" ? (
        <div className="space-y-5">
          {aiPanel}
          <AiCard p={p} />
        </div>
      ) : null}
      {tab === "Behaviour" ? (
        <div className="space-y-5">
          <BehaviourCard p={p} />
          <BehaviourDetail p={p} />
        </div>
      ) : null}
      {tab === "Social & paid" ? <SocialPaidCard p={p} full /> : null}
      {tab === "Blog posts" ? <BlogCard p={p} full /> : null}
      {tab === "Optimise" ? <OptimiseCard p={p} full /> : null}

      <p className="text-xs text-muted-foreground">
        Updated {new Date(p.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · cached for 1 hour · Search Console lags about 3 days.
      </p>
    </div>
  );
}

export default InsightsDashboard;
