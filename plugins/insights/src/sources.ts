import { list, type ResolvedInsightsConfig } from "./config";
import { GoogleApiError, googleFetch, readServiceAccount, serviceAccountEmail } from "./google";
import type { GaData, GscData, GscRow, Metric, PaidData, RangeDays, ReportWindow, SourceResult } from "./types";

/** AI assistants / answer engines, matched against GA4 sessionSource. Label → pattern. */
export const AI_SOURCES: { label: string; re: RegExp }[] = [
  { label: "ChatGPT", re: /chatgpt|chat\.openai/i },
  { label: "Perplexity", re: /perplexity/i },
  { label: "Gemini", re: /gemini\.google|bard\.google/i },
  { label: "Claude", re: /claude\.ai/i },
  { label: "Copilot", re: /copilot\.microsoft|copilot\.cloud|bing\.com\/chat/i },
  { label: "Meta AI", re: /meta\.ai/i },
  { label: "DeepSeek", re: /deepseek/i },
  { label: "Grok", re: /grok\.com/i },
  { label: "Mistral", re: /mistral/i },
  { label: "You.com", re: /you\.com/i },
  { label: "Phind", re: /phind/i },
  { label: "Poe", re: /poe\.com/i },
];
const AI_REGEX =
  "(chatgpt|chat\\.openai|perplexity|gemini\\.google|bard\\.google|claude\\.ai|copilot\\.microsoft|copilot\\.cloud|meta\\.ai|deepseek|grok\\.com|mistral|you\\.com|phind|poe\\.com)";

export function aiLabel(source: string) {
  return AI_SOURCES.find((a) => a.re.test(source))?.label ?? source;
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}
function daysAgo(n: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}
export function rangeWindows(days: RangeDays, lagDays = 1): ReportWindow {
  const end = daysAgo(lagDays);
  const start = daysAgo(lagDays + days - 1);
  const prevEnd = daysAgo(lagDays + days);
  const prevStart = daysAgo(lagDays + 2 * days - 1);
  return { start: ymd(start), end: ymd(end), prevStart: ymd(prevStart), prevEnd: ymd(prevEnd) };
}

/** Exact dates the user chose. The previous period is the same number of days immediately before. */
export function rangeFromDates(start: string, end: string): ReportWindow {
  const length = Math.max(dayList(start, end).length, 1);
  const prevEnd = new Date(`${start}T00:00:00Z`);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - (length - 1));
  return { start, end, prevStart: ymd(prevStart), prevEnd: ymd(prevEnd) };
}
/** All YYYY-MM-DD dates in [start, end]. */
export function dayList(start: string, end: string) {
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  while (d <= e) {
    out.push(ymd(d));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** Turn a Google error into a message with a concrete next step. */
export function describeError(e: unknown, what: "ga" | "gsc" | "sheet"): { message: string; hint?: string } {
  const message = e instanceof Error ? e.message : String(e);
  const email = serviceAccountEmail();
  const who = email ? `the service account ${email}` : "the service account (client_email in GOOGLE_SERVICE_ACCOUNT_JSON)";
  if (e instanceof GoogleApiError && (e.status === 403 || e.status === 404)) {
    const hint =
      what === "sheet"
        ? `Open the dashboard sheet, click Share and add ${who} as a Viewer.`
        : what === "gsc"
          ? `In Search Console → Settings → Users and permissions, add ${who} (Restricted is enough), and check the property value matches exactly.`
          : `In GA4 → Admin → Property access management, add ${who} as a Viewer, and check the property ID is the numeric one.`;
    return { message, hint };
  }
  if (/token exchange failed/i.test(message))
    return { message, hint: "GOOGLE_SERVICE_ACCOUNT_JSON was rejected by Google. Check the key is current and not deleted." };
  return { message };
}

/* ---------------- GA4 ---------------- */

type GaRow = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type GaResp = { rows?: GaRow[] };

async function runReport(propertyId: string, body: Record<string, unknown>) {
  const r = await googleFetch<GaResp>(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
    body,
  );
  return r.rows ?? [];
}

const dv = (r: GaRow, i: number) => r.dimensionValues?.[i]?.value ?? "";
const mv = (r: GaRow, i: number) => num(r.metricValues?.[i]?.value);
const gaDate = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

export async function fetchGa(cfg: ResolvedInsightsConfig, w: ReportWindow): Promise<SourceResult<GaData>> {
  const missing: string[] = [];
  const propertyId = cfg.ga4PropertyId;
  if (!propertyId) missing.push("GA4 property ID (settings or GA4_PROPERTY_ID)");
  if (!readServiceAccount()) missing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (missing.length) return { status: "missing", missing };

  const trialNames = list(cfg.trialEvents);
  const leadNames = list(cfg.leadEvents);
  const formNames = list(cfg.formEvents);
  const allEvents = [...new Set([...trialNames, ...leadNames, ...formNames])];
  const excluded = new Set(list(cfg.excludeDateHours));
  let pricingRe: RegExp;
  try {
    pricingRe = new RegExp(cfg.pricingPathPattern || "^(/en)?/pricing");
  } catch {
    pricingRe = /^(\/en)?\/pricing/;
  }

  const cur = { startDate: w.start, endDate: w.end, name: "current" };
  const prev = { startDate: w.prevStart, endDate: w.prevEnd, name: "previous" };
  const both = [cur, prev];
  const one = [cur];
  const dates = dayList(w.start, w.end);

  try {
    const [totals, daily, pages, events, ai, landing, devices, utm, channels] = await Promise.all([
      runReport(propertyId, {
        dateRanges: both,
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
          { name: "bounceRate" },
          { name: "screenPageViewsPerSession" },
        ],
      }),
      runReport(propertyId, {
        dateRanges: one,
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
          { name: "bounceRate" },
          { name: "screenPageViewsPerSession" },
        ],
        limit: 400,
      }),
      runReport(propertyId, {
        dateRanges: one,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }, { name: "userEngagementDuration" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 1000,
      }),
      allEvents.length
        ? runReport(propertyId, {
            dateRanges: both,
            dimensions: [{ name: "eventName" }, { name: "dateHour" }],
            metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
            dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: allEvents } } },
            limit: 100000,
          })
        : Promise.resolve([] as GaRow[]),
      runReport(propertyId, {
        dateRanges: both,
        dimensions: [{ name: "sessionSource" }],
        metrics: [{ name: "sessions" }, { name: "engagedSessions" }, { name: "keyEvents" }],
        dimensionFilter: {
          filter: { fieldName: "sessionSource", stringFilter: { matchType: "PARTIAL_REGEXP", value: AI_REGEX, caseSensitive: false } },
        },
        limit: 100,
      }),
      runReport(propertyId, {
        dateRanges: one,
        dimensions: [{ name: "landingPage" }],
        metrics: [{ name: "sessions" }, { name: "engagementRate" }, { name: "bounceRate" }, { name: "keyEvents" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 250,
      }),
      runReport(propertyId, { dateRanges: one, dimensions: [{ name: "deviceCategory" }], metrics: [{ name: "sessions" }] }),
      runReport(propertyId, {
        dateRanges: one,
        dimensions: [{ name: "sessionSource" }, { name: "sessionMedium" }, { name: "sessionCampaignName" }],
        metrics: [{ name: "sessions" }, { name: "keyEvents" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 200,
      }),
      runReport(propertyId, {
        dateRanges: one,
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }, { name: "keyEvents" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
    ]);

    // With 2 date ranges GA4 appends a "dateRange" dimension as the last dimension.
    const isPrev = (r: GaRow, idx: number) => dv(r, idx) === "previous";
    const dayIdx = new Map(dates.map((d, i) => [d, i]));
    const seriesOf = (i: number) => {
      const s = new Array(dates.length).fill(0) as number[];
      for (const r of daily) {
        const k = dayIdx.get(gaDate(dv(r, 0)));
        if (k !== undefined) s[k] = mv(r, i);
      }
      return s;
    };
    const metric = (i: number): Metric => {
      const c = totals.find((r) => !isPrev(r, 0));
      const p = totals.find((r) => isPrev(r, 0));
      return { current: c ? mv(c, i) : 0, previous: p ? mv(p, i) : 0, series: seriesOf(i) };
    };

    const evMap = new Map<string, { current: number; previous: number }>();
    const evSeries = (names: string[]) => {
      const set = new Set(names);
      const m: Metric = { current: 0, previous: 0, series: new Array(dates.length).fill(0) as number[] };
      for (const r of events) {
        const dh = dv(r, 1);
        if (excluded.has(dh) || !set.has(dv(r, 0))) continue;
        if (isPrev(r, 2)) m.previous += mv(r, 0);
        else {
          m.current += mv(r, 0);
          const k = dayIdx.get(gaDate(dh.slice(0, 8)));
          if (k !== undefined) m.series![k]! += mv(r, 0);
        }
      }
      return m;
    };
    let wasExcluded = false;
    for (const r of events) {
      if (excluded.has(dv(r, 1))) {
        wasExcluded = true;
        continue;
      }
      const name = dv(r, 0);
      const e = evMap.get(name) ?? { current: 0, previous: 0 };
      if (isPrev(r, 2)) e.previous += mv(r, 0);
      else e.current += mv(r, 0);
      evMap.set(name, e);
    }
    const trials = evSeries(trialNames);
    const leads = evSeries(leadNames);
    const usersFor = (names: string[]) => {
      const set = new Set(names);
      return events
        .filter((r) => !isPrev(r, 2) && !excluded.has(dv(r, 1)) && set.has(dv(r, 0)))
        .reduce((s, r) => s + mv(r, 1), 0);
    };

    const aiMap = new Map<string, { sessions: number; previous: number; engaged: number; keyEvents: number }>();
    for (const r of ai) {
      const s = aiLabel(dv(r, 0));
      const e = aiMap.get(s) ?? { sessions: 0, previous: 0, engaged: 0, keyEvents: 0 };
      if (isPrev(r, 1)) e.previous += mv(r, 0);
      else {
        e.sessions += mv(r, 0);
        e.engaged += mv(r, 1);
        e.keyEvents += mv(r, 2);
      }
      aiMap.set(s, e);
    }
    const aiReferrals = [...aiMap.entries()].map(([source, v]) => ({ source, ...v })).sort((a, b) => b.sessions - a.sessions);

    const pageRows = pages.map((r) => ({
      path: dv(r, 0),
      views: mv(r, 0),
      users: mv(r, 1),
      avgTime: mv(r, 1) > 0 ? mv(r, 2) / mv(r, 1) : 0,
    }));
    const pricingUsers = pageRows.filter((p) => pricingRe.test(p.path)).reduce((s, p) => s + p.users, 0);
    const users = metric(0);

    return {
      status: "ok",
      data: {
        totals: {
          activeUsers: users,
          sessions: metric(1),
          engagementRate: metric(2),
          avgSessionDuration: metric(3),
          bounceRate: metric(4),
          pagesPerSession: metric(5),
        },
        trials,
        leads,
        keyEvents: [...evMap.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.current - a.current),
        topPages: pageRows,
        aiReferrals,
        aiTotal: {
          current: aiReferrals.reduce((s, r) => s + r.sessions, 0),
          previous: aiReferrals.reduce((s, r) => s + r.previous, 0),
        },
        landingPages: landing.map((r) => ({
          path: dv(r, 0),
          sessions: mv(r, 0),
          engagementRate: mv(r, 1),
          bounceRate: mv(r, 2),
          keyEvents: mv(r, 3),
        })),
        devices: devices.map((r) => ({ device: dv(r, 0), sessions: mv(r, 0) })),
        funnel: [
          { step: "Page view", users: users.current },
          { step: "View pricing", users: pricingUsers },
          { step: "Start trial", users: usersFor(trialNames) },
          { step: "Form submit", users: usersFor(formNames) },
        ],
        utm: utm
          .filter((r) => !/^\((not set|direct|organic|referral)\)$/.test(dv(r, 2)))
          .slice(0, 30)
          .map((r) => ({ source: dv(r, 0), medium: dv(r, 1), campaign: dv(r, 2), sessions: mv(r, 0), keyEvents: mv(r, 1) })),
        channels: channels.map((r) => ({ channel: dv(r, 0), sessions: mv(r, 0), keyEvents: mv(r, 1) })),
        excludedTestWindow: wasExcluded,
      },
    };
  } catch (e) {
    return { status: "error", ...describeError(e, "ga") };
  }
}

/* ---------------- Search Console ---------------- */

type GscResp = { rows?: { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }[] };

export async function fetchGsc(cfg: ResolvedInsightsConfig, w: ReportWindow): Promise<SourceResult<GscData>> {
  const missing: string[] = [];
  const site = cfg.gscSiteUrl;
  if (!site) missing.push("Search Console property (settings or GSC_SITE_URL)");
  if (!readServiceAccount()) missing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (missing.length) return { status: "missing", missing };

  const dates = dayList(w.start, w.end);
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  const q = (startDate: string, endDate: string, dimensions: string[], rowLimit = 25) =>
    googleFetch<GscResp>(url, { startDate, endDate, dimensions, rowLimit, dataState: "all" }).then((r) => r.rows ?? []);

  try {
    const [tc, tp, byDate, queries, pages, pq] = await Promise.all([
      q(w.start, w.end, []),
      q(w.prevStart, w.prevEnd, []),
      q(w.start, w.end, ["date"], 400),
      q(w.start, w.end, ["query"], 50),
      q(w.start, w.end, ["page"], 50),
      q(w.start, w.end, ["page", "query"], 5000),
    ]);
    const t = (rows: GscResp["rows"]) => rows?.[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const c = t(tc);
    const p = t(tp);
    const s = (f: "clicks" | "impressions" | "ctr" | "position") => {
      const m = new Map(byDate.map((r) => [r.keys?.[0] ?? "", r[f]]));
      return dates.map((d) => m.get(d) ?? 0);
    };
    const toRow = (r: NonNullable<GscResp["rows"]>[number]): GscRow => ({
      key: r.keys?.[0] ?? "",
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
    });
    return {
      status: "ok",
      data: {
        totals: {
          clicks: { current: c.clicks, previous: p.clicks, series: s("clicks") },
          impressions: { current: c.impressions, previous: p.impressions, series: s("impressions") },
          ctr: { current: c.ctr, previous: p.ctr, series: s("ctr") },
          position: { current: c.position, previous: p.position, series: s("position") },
        },
        queries: queries.map(toRow),
        pages: pages.map(toRow),
        pageQuery: pq.map((r) => ({
          page: r.keys?.[0] ?? "",
          query: r.keys?.[1] ?? "",
          clicks: r.clicks,
          impressions: r.impressions,
          ctr: r.ctr,
          position: r.position,
        })),
        window: { start: w.start, end: w.end },
      },
    };
  } catch (e) {
    return { status: "error", ...describeError(e, "gsc") };
  }
}

/* ---------------- Paid ads (Google Sheet tab) ---------------- */

type SheetResp = { values?: unknown[][] };

export function parsePaidSheet(values: unknown[][], w: ReportWindow, cfg: Pick<ResolvedInsightsConfig, "cplBenchmark" | "cplBenchmarkLabel">): PaidData {
  const rows = values.map((r) => r.map((c) => (c == null ? "" : String(c).trim())));
  const findHeader = (label: string) => rows.findIndex((r) => (r[0] ?? "").toUpperCase() === label);
  const block = (start: number) => {
    const out: string[][] = [];
    for (let i = start + 1; i < rows.length; i++) {
      const r = rows[i]!;
      if (!r.some(Boolean)) break;
      out.push(r);
    }
    return out;
  };

  let benchmark = cfg.cplBenchmark;
  const bRow = rows.find((r) => /cpl benchmark/i.test(r[0] ?? ""));
  if (bRow && num(bRow[1]) > 0) benchmark = num(bRow[1]);

  const campaigns: PaidData["campaigns"] = [];
  const ci = findHeader("CAMPAIGNS");
  if (ci >= 0) {
    const h = rows[ci]!.map((x) => x.toLowerCase());
    const col = (re: RegExp) => h.findIndex((x) => re.test(x));
    const cSpend = col(/^spend/);
    const cLeads = col(/lead-form leads|^leads/);
    const cStatus = col(/^status/);
    for (const r of block(ci)) {
      if (/^total$/i.test(r[0] ?? "")) continue;
      const spend = num(r[cSpend]);
      const leads = num(r[cLeads]);
      campaigns.push({ name: r[0] ?? "", status: cStatus >= 0 ? (r[cStatus] ?? "") : "", spend, leads, cpl: leads > 0 ? spend / leads : null });
    }
  }

  const dates = dayList(w.start, w.end);
  const di = findHeader("DAILY");
  const sum = { spend: 0, leads: 0, startTrial: 0, pixelLead: 0 };
  const prev = { spend: 0, leads: 0 };
  const series = { spend: dates.map(() => 0), leads: dates.map(() => 0) };
  let daysWithData = 0;
  if (di >= 0) {
    const h = rows[di]!.map((x) => x.toLowerCase());
    const col = (re: RegExp) => h.findIndex((x) => re.test(x));
    const cSpendManual = col(/spend.*(enter|perf)/);
    const cSpendAuto = col(/spend.*adspirer|^spend/);
    const cLeads = col(/lead-form leads|^leads/);
    const cTrial = col(/starttrial/);
    const cPLead = col(/pixel lead/);
    for (const r of block(di)) {
      const d = r[0] ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const manual = cSpendManual >= 0 ? r[cSpendManual] : "";
      const spend = manual ? num(manual) : num(r[cSpendAuto]);
      const leads = num(r[cLeads]);
      if (d >= w.start && d <= w.end) {
        sum.spend += spend;
        sum.leads += leads;
        sum.startTrial += cTrial >= 0 ? num(r[cTrial]) : 0;
        sum.pixelLead += cPLead >= 0 ? num(r[cPLead]) : 0;
        const k = dates.indexOf(d);
        if (k >= 0) {
          series.spend[k]! += spend;
          series.leads[k]! += leads;
        }
        if (spend || leads) daysWithData++;
      } else if (d >= w.prevStart && d <= w.prevEnd) {
        prev.spend += spend;
        prev.leads += leads;
      }
    }
  }

  return {
    benchmark,
    benchmarkLabel: cfg.cplBenchmarkLabel,
    campaigns,
    range: { ...sum, cpl: sum.leads > 0 ? sum.spend / sum.leads : null },
    previous: { ...prev, cpl: prev.leads > 0 ? prev.spend / prev.leads : null },
    series,
    daysWithData,
  };
}

export async function fetchPaid(cfg: ResolvedInsightsConfig, w: ReportWindow): Promise<SourceResult<PaidData>> {
  const missing: string[] = [];
  const sheetId = cfg.dashboardSheetId;
  if (!sheetId) missing.push("Dashboard sheet ID (settings or DASHBOARD_SHEET_ID)");
  if (!readServiceAccount()) missing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (missing.length) return { status: "missing", missing };
  try {
    const range = encodeURIComponent(`'${(cfg.paidSheetTab || "Paid ads").replace(/'/g, "''")}'!A1:Z1000`);
    const r = await googleFetch<SheetResp>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}?valueRenderOption=FORMATTED_VALUE`,
    );
    return { status: "ok", data: parsePaidSheet(r.values ?? [], w, cfg) };
  } catch (e) {
    return { status: "error", ...describeError(e, "sheet") };
  }
}
