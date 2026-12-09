import type { ResolvedInsightsConfig } from "./config";
import { serviceAccountEmail } from "./google";
import { dayList, fetchGa, fetchGsc, fetchPaid, rangeFromDates, rangeWindows } from "./sources";
import type {
  BlogRow,
  ContentAudit,
  GaData,
  GscData,
  InsightsHost,
  InsightsPayload,
  InsightsRange,
  Metric,
  PaidData,
  RangeDays,
  ReportWindow,
  Suggestion,
} from "./types";

const TTL_MS = 60 * 60 * 1000; // ~1 hour
const cache = new Map<string, { at: number; value: InsightsPayload }>();

export function parseRange(v: string | string[] | undefined): RangeDays {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return n === 7 || n === 90 ? n : 28;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;

function oneParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Preset `days`, or `from`/`to` when both are a valid inclusive range of at most 366 days. */
export function parseInsightsRange(sp: {
  days?: string | string[];
  from?: string | string[];
  to?: string | string[];
}): InsightsRange {
  const from = oneParam(sp.from);
  const to = oneParam(sp.to);
  if (ISO_DATE.test(from) && ISO_DATE.test(to) && from <= to && to <= todayIso()) {
    const span = dayList(from, to).length;
    if (span >= 1 && span <= MAX_RANGE_DAYS) return { days: null, from, to };
  }
  return { days: parseRange(sp.days), from: null, to: null };
}

function windowsFor(range: InsightsRange, lagDays: number): ReportWindow {
  if (range.from && range.to) return rangeFromDates(range.from, range.to);
  return rangeWindows(range.days ?? 28, lagDays);
}

export function normPath(p: string) {
  let path = p;
  try {
    if (/^https?:/i.test(p)) path = new URL(p).pathname;
  } catch {
    /* keep */
  }
  return path.replace(/^\/en(?=\/|$)/, "").replace(/\/+$/, "") || "/";
}

export function buildBlogRows(
  content: ContentAudit,
  gsc: GscData | null,
  ga: GaData | null,
  blogPrefix: string,
): BlogRow[] {
  const prefix = "/" + blogPrefix.replace(/^\/+|\/+$/g, "");
  return content.posts.map((p) => {
    const path = `${prefix === "/" ? "" : prefix}/${p.slug}`;
    const kw = p.focusKeyword.toLowerCase();
    const pq = (gsc?.pageQuery ?? []).filter((r) => normPath(r.page) === path);
    const kwRows = kw ? pq.filter((r) => r.query.toLowerCase().includes(kw)) : [];
    const kwImpr = kwRows.reduce((s, r) => s + r.impressions, 0);
    const landing = (ga?.landingPages ?? []).filter((l) => normPath(l.path) === path);
    const page = (ga?.topPages ?? []).filter((l) => normPath(l.path) === path);
    const views = page.reduce((s, l) => s + l.views, 0);
    const users = page.reduce((s, l) => s + l.users, 0);
    return {
      title: p.title,
      slug: p.slug,
      url: path,
      focusKeyword: p.focusKeyword,
      views: ga ? views : null,
      avgTime: ga && users > 0 ? page.reduce((s, l) => s + l.avgTime * l.users, 0) / users : null,
      sessions: ga ? landing.reduce((s, l) => s + l.sessions, 0) : null,
      keyEvents: ga ? landing.reduce((s, l) => s + l.keyEvents, 0) : null,
      pageClicks: pq.reduce((s, r) => s + r.clicks, 0),
      pageImpressions: pq.reduce((s, r) => s + r.impressions, 0),
      kwPosition: kwImpr > 0 ? kwRows.reduce((s, r) => s + r.position * r.impressions, 0) / kwImpr : null,
    };
  });
}

export function buildSuggestions(
  ga: GaData | null,
  gsc: GscData | null,
  paid: PaidData | null,
  content: ContentAudit,
  cfg: Pick<ResolvedInsightsConfig, "blogPathPrefix">,
): Suggestion[] {
  const out: Suggestion[] = [];
  const posts = content.posts;

  // Content checks (from the site's own database).
  const longTitles = posts.filter((p) => (p.seoTitle || p.title).length > 60);
  if (longTitles.length)
    out.push({
      severity: "medium",
      area: "SEO",
      title: "Shorten long titles",
      text: `${longTitles.length} post${longTitles.length > 1 ? "s have" : " has"} an SEO title over 60 characters, so Google cuts it off.`,
      items: longTitles.slice(0, 8).map((p) => `${p.seoTitle || p.title} (${(p.seoTitle || p.title).length})`),
    });
  const badDesc = posts.filter((p) => !p.seoDescription || p.seoDescription.length > 160 || p.seoDescription.length < 70);
  if (badDesc.length)
    out.push({
      severity: badDesc.some((p) => !p.seoDescription) ? "high" : "medium",
      area: "SEO",
      title: "Improve meta descriptions",
      text: `${badDesc.length} post${badDesc.length > 1 ? "s have" : " has"} a missing, too short (<70) or too long (>160) meta description.`,
      items: badDesc.slice(0, 8).map((p) => `${p.title} (${p.seoDescription ? `${p.seoDescription.length} chars` : "missing"})`),
    });
  const noAlt = posts.filter((p) => p.imagesWithoutAlt > 0);
  if (noAlt.length)
    out.push({
      severity: "medium",
      area: "Accessibility",
      title: "Add image alt text",
      text: `${noAlt.reduce((s, p) => s + p.imagesWithoutAlt, 0)} images in ${noAlt.length} post${noAlt.length > 1 ? "s" : ""} have no alt text.`,
      items: noAlt.slice(0, 8).map((p) => `${p.title} (${p.imagesWithoutAlt})`),
    });
  const noLinks = posts.filter((p) => p.internalLinks === 0);
  if (noLinks.length)
    out.push({
      severity: "medium",
      area: "SEO",
      title: "Add internal links",
      text: `${noLinks.length} post${noLinks.length > 1 ? "s have" : " has"} no links to other pages on this site.`,
      items: noLinks.slice(0, 8).map((p) => p.title),
    });
  const noKw = posts.filter((p) => !p.focusKeyword);
  if (noKw.length)
    out.push({
      severity: "low",
      area: "SEO",
      title: "Set focus keywords",
      text: `${noKw.length} post${noKw.length > 1 ? "s have" : " has"} no focus keyword in the SEO fields.`,
      items: noKw.slice(0, 8).map((p) => p.title),
    });

  if (gsc) {
    const lowCtr = gsc.queries.filter((q) => q.impressions >= 100 && q.ctr < 0.02 && q.position <= 15);
    if (lowCtr.length)
      out.push({
        severity: "high",
        area: "Search",
        title: "Fix low click-through",
        text: "These searches show the site often but rarely get clicked. Rewrite the title and description of the ranking page.",
        items: lowCtr.slice(0, 8).map((q) => `"${q.key}": ${q.impressions} impr., ${(q.ctr * 100).toFixed(1)}% CTR, pos. ${q.position.toFixed(1)}`),
      });
    const page2 = gsc.queries.filter((q) => q.impressions >= 50 && q.position > 8 && q.position <= 20);
    if (page2.length)
      out.push({
        severity: "medium",
        area: "Search",
        title: "Push page-2 searches up",
        text: "Add a section, FAQ or internal links for these searches to move them onto page 1.",
        items: page2.slice(0, 8).map((q) => `"${q.key}": pos. ${q.position.toFixed(1)}`),
      });
  }
  if (ga) {
    const bouncy = ga.landingPages.slice(0, 30).filter((l) => l.sessions >= 30 && l.bounceRate >= 0.7);
    if (bouncy.length)
      out.push({
        severity: "high",
        area: "Behaviour",
        title: "Reduce bounce on landing pages",
        text: "Add a clear next step (pricing, trial or demo) above the fold.",
        items: bouncy.map((l) => `${l.path}: ${(l.bounceRate * 100).toFixed(0)}% of ${l.sessions} sessions`),
      });
    const noConv = ga.landingPages.slice(0, 30).filter((l) => l.sessions >= 50 && l.keyEvents === 0);
    if (noConv.length)
      out.push({
        severity: "medium",
        area: "Conversion",
        title: "Add a call to action",
        text: "These pages get traffic but no sign-ups or leads.",
        items: noConv.map((l) => `${l.path}: ${l.sessions} sessions`),
      });
    const mobile = ga.devices.find((d) => d.device === "mobile")?.sessions ?? 0;
    const total = ga.devices.reduce((s, d) => s + d.sessions, 0);
    if (total > 0 && mobile / total > 0.6)
      out.push({
        severity: "low",
        area: "Behaviour",
        title: "Check pages on mobile",
        text: `${Math.round((mobile / total) * 100)}% of sessions are on mobile. Review key pages on a phone first.`,
      });
    const [view, pricing] = ga.funnel;
    if (view && pricing && view.users >= 50 && pricing.users / view.users < 0.05)
      out.push({
        severity: "medium",
        area: "Funnel",
        title: "Link more to pricing",
        text: `Only ${((pricing.users / view.users) * 100).toFixed(1)}% of visitors reach the pricing page.`,
      });
    if (ga.aiTotal.current === 0)
      out.push({
        severity: "low",
        area: "AI answers",
        title: "No visits from AI assistants yet",
        text: "Keep FAQ blocks, structured data and llms.txt up to date so assistants can cite and link the site.",
      });
  }
  if (paid && paid.benchmark > 0 && paid.range.cpl != null && paid.range.cpl > paid.benchmark * 1.5)
    out.push({
      severity: "high",
      area: "Paid",
      title: "Meta cost per lead is high",
      text: `₹${paid.range.cpl.toFixed(0)} per lead, ${(paid.range.cpl / paid.benchmark).toFixed(1)}× the ₹${paid.benchmark} benchmark${paid.benchmarkLabel ? ` (${paid.benchmarkLabel})` : ""}.`,
    });
  void cfg;
  const rank = { high: 0, medium: 1, low: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 25);
}

async function safe<T>(fn: (() => Promise<T>) | undefined, fallback: T): Promise<T> {
  if (!fn) return fallback;
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export async function getInsights(
  cfg: ResolvedInsightsConfig,
  range: InsightsRange,
  host: InsightsHost = {},
  opts: { refresh?: boolean } = {},
): Promise<InsightsPayload> {
  const gaWindow = windowsFor(range, 1);
  const gscWindow = windowsFor(range, 3);
  const key = JSON.stringify([range, gaWindow, gscWindow, cfg.ga4PropertyId, cfg.gscSiteUrl, cfg.dashboardSheetId, cfg.blogPathPrefix, cfg.trialEvents, cfg.leadEvents, cfg.formEvents, cfg.excludeDateHours, cfg.pricingPathPattern]);
  const hit = cache.get(key);
  if (!opts.refresh && hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const w = gaWindow;
  const [ga, gsc, paid, formSubmissions, content] = await Promise.all([
    fetchGa(cfg, gaWindow),
    fetchGsc(cfg, gscWindow),
    fetchPaid(cfg, gaWindow),
    safe<Metric>(
      host.countFormSubmissions &&
        (() =>
          host.countFormSubmissions!({
            start: new Date(`${w.start}T00:00:00Z`),
            end: new Date(`${w.end}T23:59:59.999Z`),
            prevStart: new Date(`${w.prevStart}T00:00:00Z`),
            prevEnd: new Date(`${w.prevEnd}T23:59:59.999Z`),
            days: dayList(w.start, w.end),
          })),
      { current: 0, previous: 0 },
    ),
    safe<ContentAudit>(host.loadContent, { posts: [] }),
  ]);
  const gaD = ga.status === "ok" ? ga.data : null;
  const gscD = gsc.status === "ok" ? gsc.data : null;
  const paidD = paid.status === "ok" ? paid.data : null;
  const blog = buildBlogRows(content, gscD, gaD, cfg.blogPathPrefix);
  const value: InsightsPayload = {
    days: range.days,
    window: { start: w.start, end: w.end },
    generatedAt: new Date().toISOString(),
    fixture: false,
    siteName: cfg.siteName,
    siteUrl: cfg.siteUrl,
    serviceAccountEmail: serviceAccountEmail(),
    ga,
    gsc,
    paid,
    formSubmissions,
    blog,
    suggestions: buildSuggestions(gaD, gscD, paidD, content, cfg),
  };
  // Don't cache transient errors for a full hour.
  if (ga.status !== "error" && gsc.status !== "error" && paid.status !== "error") cache.set(key, { at: Date.now(), value });
  return value;
}

/** Shared HTML checks the host can use when it builds a ContentAudit. */
export function auditHtml(html: string, siteUrl: string) {
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const imagesWithoutAlt = imgs.filter((t) => !/\balt\s*=\s*("[^"]*\S[^"]*"|'[^']*\S[^']*')/i.test(t)).length;
  let host = "";
  try {
    host = siteUrl ? new URL(siteUrl).host : "";
  } catch {
    /* ignore */
  }
  const hrefs = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1] ?? "");
  const internalLinks = hrefs.filter((h) => h.startsWith("/") || (host && h.includes(host))).length;
  return { imagesWithoutAlt, internalLinks };
}
