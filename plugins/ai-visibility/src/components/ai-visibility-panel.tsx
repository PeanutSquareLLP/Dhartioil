"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  Crown,
  Globe,
  History,
  Lightbulb,
  Link2,
  ListChecks,
  MessageSquareQuote,
  Play,
  Settings,
  Swords,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { ENGINE_IDS, type EngineId, type FixItem, type VisibilityReport } from "../types";

type View = "overview" | "prompts" | "citations" | "competitors" | "fixes" | "runs";

/** Same pill row as the insights dashboard's main tabs. */
const VIEWS: { id: View; label: string }[] = [
  { id: "overview", label: "Summary" },
  { id: "prompts", label: "Prompt ranking" },
  { id: "citations", label: "Citations" },
  { id: "competitors", label: "Competitors" },
  { id: "fixes", label: "Fix list" },
  { id: "runs", label: "Runs" },
];

const ENGINE_SHORT: Record<EngineId, string> = { chatgpt: "ChatGPT", gemini: "Gemini", perplexity: "Perplexity", claude: "Claude", ai_overviews: "AI Overv." };

const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
const fmt = (n: number) => n.toLocaleString("en-IN");
const ist = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/* ---------------- building blocks (match the insights dashboard) ---------------- */

function Card({ icon: Icon, title, sub, action, children }: { icon?: LucideIcon; title: string; sub?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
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

/** Same sparkline as the insights dashboard. */
function Spark({ data, color, height = 34 }: { data?: number[]; color: string; height?: number }) {
  if (!data || data.length < 2 || data.every((v) => v === 0)) return <div style={{ height }} className="w-[76px]" />;
  const w = 76;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - 2 - ((v - min) / span) * (height - 4)}`).join(" ");
  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const TONES = {
  indigo: { chip: "bg-indigo-50 text-indigo-600", line: "#6366f1" },
  green: { chip: "bg-emerald-50 text-emerald-600", line: "#10b981" },
  violet: { chip: "bg-violet-50 text-violet-600", line: "#8b5cf6" },
  orange: { chip: "bg-orange-50 text-orange-600", line: "#f97316" },
} as const;

/** Same KPI tile as the insights dashboard. */
function Stat({ icon: Icon, label, value, note, tone = "indigo", series }: { icon: LucideIcon; label: string; value: string; note?: ReactNode; tone?: keyof typeof TONES; series?: number[] }) {
  const t = TONES[tone];
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-center gap-2">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${t.chip}`}>
          <Icon className="size-4" />
        </span>
        <span className="line-clamp-2 text-xs font-medium leading-tight text-foreground/80">{label}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <div className="min-w-0">
          <div className="whitespace-nowrap text-xl font-semibold tabular-nums tracking-tight 2xl:text-2xl">{value}</div>
          {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
        </div>
        {series ? <Spark data={series} color={t.line} /> : null}
      </div>
    </div>
  );
}

/** Same change line as the insights dashboard (percentage points for shares). */
function Delta({ current, previous }: { current: number; previous: number }) {
  if (!previous) return <span className="text-xs text-muted-foreground">no prior data</span>;
  const diff = (current - previous) * 100;
  const Icon = diff >= 0 ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${Math.abs(diff) < 0.05 ? "text-muted-foreground" : diff > 0 ? "text-emerald-600" : "text-red-600"}`}>
      <Icon className="size-3" />
      {Math.abs(diff).toFixed(1)} pts
    </span>
  );
}

function RankPill({ rank, brand }: { rank: number | null | undefined; brand?: string }) {
  if (rank === undefined) return <span className="text-xs text-muted-foreground">—</span>;
  if (rank === null) return <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">MISSING</span>;
  const cls = rank === 1 ? "bg-emerald-500 text-white" : rank <= 3 ? "bg-teal-100 text-teal-800" : "bg-amber-100 text-amber-800";
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{brand ? `${brand} ` : ""}#{rank}</span>;
}

function Meter({ value, tone = "bg-indigo-500" }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed bg-muted/40 p-4 text-sm text-muted-foreground">{children}</p>;
}

const SEVERITY: Record<FixItem["severity"], string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-sky-50 text-sky-700 ring-sky-200",
};

/* ---------------- views ---------------- */

function Overview({ r }: { r: VisibilityReport }) {
  const t = r.totals;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Target} label="Named in AI answers" value={pct(t.visibility)} note={<Delta current={t.visibility} previous={t.prevVisibility} />} series={t.series} />
        <Stat icon={Crown} tone="green" label="Ranked #1" value={fmt(t.firstPlace)} note={`of ${fmt(t.answers)} answers`} />
        <Stat icon={TrendingUp} tone="violet" label="Avg. rank when named" value={t.avgRank ? `#${t.avgRank.toFixed(1)}` : "—"} />
        <Stat icon={Link2} tone="orange" label="Answers citing our site" value={pct(t.citedShare)} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card icon={Bot} title="By engine" sub="Share of answers that name us">
          {r.perEngine.length ? (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-2 text-left font-medium">Engine</th>
                  <th className="py-2 text-left font-medium">Named</th>
                  <th className="py-2 text-right font-medium">#1</th>
                  <th className="py-2 text-right font-medium">Avg rank</th>
                </tr>
              </thead>
              <tbody>
                {r.perEngine.map((e) => (
                  <tr key={e.engine} className="border-b last:border-0">
                    <td className="py-2">{e.label}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <Meter value={e.visibility} />
                        <span className="tabular-nums text-xs">{e.answers ? pct(e.visibility) : "—"}</span>
                      </div>
                    </td>
                    <td className="py-2 text-right tabular-nums">{e.firstPlace}</td>
                    <td className="py-2 text-right tabular-nums">{e.avgRank ? `#${e.avgRank.toFixed(1)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>No engine has answers yet.</Empty>
          )}
        </Card>
        <Fixes fixes={r.fixes.slice(0, 3)} compact />
      </div>
    </div>
  );
}

function PromptRanking({ r }: { r: VisibilityReport }) {
  const engines = ENGINE_IDS.filter((e) => r.perEngine.some((p) => p.engine === e));
  const topics = ["All", ...Array.from(new Set(r.prompts.map((p) => p.topic)))];
  const [topic, setTopic] = useState("All");
  const rows = r.prompts.filter((p) => topic === "All" || p.topic === topic);
  return (
    <Card icon={MessageSquareQuote} title="Prompt ranking" sub={`Where ${r.brandName} appears for each buyer question (latest answer per engine)`}>
      <div className="mb-3 flex flex-wrap gap-1">
        {topics.map((t) => (
          <button key={t} onClick={() => setTopic(t)} className={`rounded-full border px-3 py-1 text-xs ${topic === t ? "border-indigo-600 bg-indigo-600 text-white" : "hover:bg-muted"}`}>
            {t}
          </button>
        ))}
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="px-1.5 py-2 text-left font-medium">Prompt</th>
                {engines.map((e) => (
                  <th key={e} className="px-1.5 py-2 text-center font-medium">
                    {ENGINE_SHORT[e]}
                  </th>
                ))}
                <th className="px-1.5 py-2 text-left font-medium">Named</th>
                <th className="px-1.5 py-2 text-left font-medium">Usually #1</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.promptId} className="border-b last:border-0">
                  <td className="max-w-[320px] px-1.5 py-2">
                    <div className="truncate" title={p.prompt}>
                      &ldquo;{p.prompt}&rdquo;
                    </div>
                    <div className="text-[11px] text-muted-foreground">{p.topic}</div>
                  </td>
                  {engines.map((e) => (
                    <td key={e} className="px-1.5 py-2 text-center">
                      <RankPill rank={p.ranks[e]} />
                    </td>
                  ))}
                  <td className="px-1.5 py-2">
                    <div className="flex items-center gap-2">
                      <Meter value={p.visibility} tone={p.visibility ? "bg-teal-500" : "bg-red-400"} />
                      <span className="text-xs tabular-nums">{pct(p.visibility)}</span>
                    </div>
                  </td>
                  <td className="max-w-[140px] truncate px-1.5 py-2 text-xs">{p.leader ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No answers in this period yet.</Empty>
      )}
    </Card>
  );
}

function Citations({ r }: { r: VisibilityReport }) {
  const max = Math.max(1, ...r.domains.map((d) => d.count));
  return (
    <Card icon={Link2} title="Citation overview" sub="Sites the AI engines cite when answering our buyer questions">
      {r.domains.length ? (
        <ul className="space-y-2">
          {r.domains.map((d) => (
            <li key={d.domain} className="flex items-center gap-3 text-[13px]">
              <Globe className="size-4 shrink-0 text-muted-foreground" />
              <span className={`w-48 truncate ${d.isOurs ? "font-semibold text-emerald-700" : ""}`}>
                {d.domain}
                {d.isOurs ? " (ours)" : ""}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${d.isOurs ? "bg-emerald-500" : "bg-indigo-500/70"}`} style={{ width: `${(d.count / max) * 100}%` }} />
              </div>
              <span className="w-40 shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">
                {fmt(d.count)} cites · {d.prompts} prompts
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No citations recorded yet. Engines with web search return their sources here.</Empty>
      )}
    </Card>
  );
}

function Competitors({ r }: { r: VisibilityReport }) {
  return (
    <Card icon={Swords} title="Competitors" sub="Share of voice: how often each brand is named, and how often it's ranked first">
      {r.competitors.some((c) => c.mentions) ? (
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="px-1.5 py-2 text-left font-medium">#</th>
              <th className="px-1.5 py-2 text-left font-medium">Brand</th>
              <th className="px-1.5 py-2 text-left font-medium">Share of answers</th>
              <th className="px-1.5 py-2 text-right font-medium">Ranked #1</th>
              <th className="px-1.5 py-2 text-right font-medium">Avg rank</th>
            </tr>
          </thead>
          <tbody>
            {r.competitors.map((c, i) => (
              <tr key={c.name} className={`border-b last:border-0 ${c.isUs ? "bg-emerald-50/60" : ""}`}>
                <td className="px-1.5 py-2 tabular-nums">{i + 1}</td>
                <td className={`px-1.5 py-2 ${c.isUs ? "font-semibold text-emerald-700" : ""}`}>{c.name}</td>
                <td className="px-1.5 py-2">
                  <div className="flex items-center gap-2">
                    <Meter value={c.share} tone={c.isUs ? "bg-emerald-500" : "bg-indigo-500"} />
                    <span className="text-xs tabular-nums">{pct(c.share)}</span>
                  </div>
                </td>
                <td className="px-1.5 py-2 text-right tabular-nums">{c.firstPlace}</td>
                <td className="px-1.5 py-2 text-right tabular-nums">{c.avgRank ? `#${c.avgRank.toFixed(1)}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>No brands named yet.</Empty>
      )}
    </Card>
  );
}

function Fixes({ fixes, compact = false }: { fixes: FixItem[]; compact?: boolean }) {
  return (
    <Card icon={Lightbulb} title={compact ? "Top fixes" : "What to fix"} sub="Ranked by impact, rebuilt after every daily run">
      {fixes.length ? (
        <ul className="space-y-2">
          {fixes.map((f, i) => (
            <li key={`${f.title}-${i}`} className="rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 shrink-0 text-indigo-600" />
                <span className="text-sm font-medium">{f.title}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ring-1 ${SEVERITY[f.severity]}`}>{f.severity}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">{f.area}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{f.text}</p>
              {f.items?.length && !compact ? (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
                  {f.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="size-4" /> Nothing urgent. Keep the daily checks running.
        </p>
      )}
    </Card>
  );
}

function Runs({ r }: { r: VisibilityReport }) {
  const badge = { running: "bg-blue-100 text-blue-700", ok: "bg-emerald-100 text-emerald-700", partial: "bg-amber-100 text-amber-800", error: "bg-red-100 text-red-700" };
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card icon={Bot} title="Engines">
        <ul className="space-y-2 text-[13px]">
          {r.engines.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <span className="font-medium">{e.label}</span>
              <span className="text-xs">
                {!e.enabled ? (
                  <span className="text-muted-foreground">Switched off</span>
                ) : e.configured ? (
                  <span className="text-emerald-700">Active</span>
                ) : (
                  <span className="text-red-700">Missing {e.missing.join(", ")}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card icon={History} title="Recent runs">
        {r.runs.length ? (
          <ul className="space-y-2 text-[13px]">
            {r.runs.map((run) => (
              <li key={run.id} className="rounded-lg border px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    {ist(run.startedAt)} IST · {run.trigger}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge[run.status]}`}>{run.status}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {run.answerCount} answers{run.errorCount ? `, ${run.errorCount} without answer` : ""}
                  {run.message ? ` · ${run.message}` : ""}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No runs yet.</Empty>
        )}
      </Card>
    </div>
  );
}

/* ---------------- panel ---------------- */

export type RunNotice = "started" | "no_engines" | "no_prompts" | "running" | "forbidden" | null;

const NOTICES: Record<Exclude<RunNotice, null>, { cls: string; text: string }> = {
  started: { cls: "border-emerald-300 bg-emerald-50 text-emerald-800", text: "Run started. It takes a few minutes; press Refresh afterwards to see the results." },
  running: { cls: "border-blue-300 bg-blue-50 text-blue-800", text: "A run is already in progress. Press Refresh in a few minutes." },
  no_engines: { cls: "border-amber-300 bg-amber-50 text-amber-900", text: "No engine is switched on with its API key set. Add keys to the server .env and check settings." },
  no_prompts: { cls: "border-amber-300 bg-amber-50 text-amber-900", text: "No active prompts. Open settings, review the starter prompts and save." },
  forbidden: { cls: "border-red-300 bg-red-50 text-red-800", text: "You don't have permission to start a run." },
};

export type AiVisibilityPanelProps = {
  load: { status: "ok"; report: VisibilityReport } | { status: "error"; message: string };
  /** Server action that starts a run; receives a form with a `back` field. */
  runAction?: (formData: FormData) => void | Promise<void>;
  backHref: string;
  settingsHref?: string;
  notice?: RunNotice;
  initialView?: View;
};

/**
 * Content of the insights dashboard's "AI answers" tab. Uses the dashboard's own
 * patterns (pill tab row, KPI tiles, cards) so it reads as part of the same screen.
 */
export function AiVisibilityPanel({ load, runAction, backHref, settingsHref, notice, initialView = "overview" }: AiVisibilityPanelProps) {
  const [view, setView] = useState<View>(initialView);
  const r = load.status === "ok" ? load.report : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1 rounded-xl border bg-card p-1" role="tablist" aria-label="AI visibility views">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setView(v.id)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium ${view === v.id ? "bg-indigo-600 text-white" : "text-foreground/80 hover:bg-muted"}`}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {r?.lastRun ? (
            <span className="text-xs text-muted-foreground">
              Last check {ist(r.lastRun.startedAt)} IST · {r.lastRun.status}
            </span>
          ) : null}
          {runAction ? (
            <form action={runAction}>
              <input type="hidden" name="back" value={backHref} />
              <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                <Play className="size-4" /> Run now
              </button>
            </form>
          ) : null}
          {settingsHref ? (
            <a href={settingsHref} className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-sm hover:bg-muted" title="Prompts, competitors and engines">
              <Settings className="size-4" />
            </a>
          ) : null}
        </div>
      </div>

      {notice ? <div className={`rounded-lg border px-4 py-2 text-sm ${NOTICES[notice].cls}`}>{NOTICES[notice].text}</div> : null}
      {r?.fixture ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">Example data (INSIGHTS_FIXTURE=1, development only). These numbers are made up.</div>
      ) : null}

      {!r ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-medium">AI visibility couldn&apos;t be loaded.</p>
          <p className="mt-1">{load.status === "error" ? load.message : null}</p>
        </div>
      ) : view === "overview" ? (
        <Overview r={r} />
      ) : view === "prompts" ? (
        <PromptRanking r={r} />
      ) : view === "citations" ? (
        <Citations r={r} />
      ) : view === "competitors" ? (
        <Competitors r={r} />
      ) : view === "fixes" ? (
        <Fixes fixes={r.fixes} />
      ) : (
        <Runs r={r} />
      )}
    </div>
  );
}

export default AiVisibilityPanel;
