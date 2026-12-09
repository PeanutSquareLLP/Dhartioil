import type { ResolvedInsightsConfig } from "./config";
import { buildBlogRows, buildSuggestions } from "./data";
import { dayList, parsePaidSheet, rangeFromDates, rangeWindows } from "./sources";
import type { ContentAudit, GaData, GscData, InsightsPayload, InsightsRange, Metric } from "./types";

/**
 * DEV ONLY. Enabled with INSIGHTS_FIXTURE=1 and never in production.
 * Used for local screenshots; every number here is made up and the UI says so.
 */
export function isFixtureMode() {
  return process.env.NODE_ENV !== "production" && process.env.INSIGHTS_FIXTURE === "1";
}

export function insightsFixture(cfg: ResolvedInsightsConfig, range: InsightsRange): InsightsPayload {
  const w = range.from && range.to ? rangeFromDates(range.from, range.to) : rangeWindows(range.days ?? 28, 1);
  const dates = dayList(w.start, w.end);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const series = (avg: number) => dates.map((_, i) => Math.max(0, avg * (0.7 + 0.5 * rnd() + i / dates.length / 3)));
  const m = (avg: number, growth = 1.1): Metric => {
    const s = series(avg);
    const cur = s.reduce((a, b) => a + b, 0);
    return { current: Math.round(cur), previous: Math.round(cur / growth), series: s };
  };
  const ratio = (v: number, p: number): Metric => ({ current: v, previous: p, series: series(v) });
  const users = m(95);
  const ga: GaData = {
    totals: {
      activeUsers: users,
      sessions: m(130, 1.08),
      engagementRate: ratio(0.62, 0.59),
      avgSessionDuration: ratio(118, 104),
      bounceRate: ratio(0.38, 0.41),
      pagesPerSession: ratio(3.4, 3.2),
    },
    trials: m(1.8, 1.3),
    leads: m(4.1, 1.2),
    keyEvents: [
      { name: "generate_lead", current: 112, previous: 94 },
      { name: "sign_up", current: 48, previous: 37 },
    ],
    topPages: [
      { path: "/", views: 1900, users: 1200, avgTime: 52 },
      { path: "/pricing", views: 420, users: 310, avgTime: 75 },
      { path: "/blog/indiamart-crm-integration", views: 380, users: 300, avgTime: 196 },
      { path: "/blog/whatsapp-automation-b2b-sales-follow-ups", views: 210, users: 180, avgTime: 141 },
      { path: "/blog/gst-quotation-crm", views: 160, users: 140, avgTime: 122 },
    ],
    aiReferrals: [
      { source: "ChatGPT", sessions: 42, previous: 25, engaged: 30, keyEvents: 3 },
      { source: "Perplexity", sessions: 14, previous: 11, engaged: 10, keyEvents: 1 },
      { source: "Gemini", sessions: 6, previous: 6, engaged: 4, keyEvents: 0 },
      { source: "Copilot", sessions: 3, previous: 0, engaged: 2, keyEvents: 0 },
    ],
    aiTotal: { current: 65, previous: 42, series: series(2.3) },
    landingPages: [
      { path: "/", sessions: 1300, engagementRate: 0.55, bounceRate: 0.45, keyEvents: 40 },
      { path: "/blog/indiamart-crm-integration", sessions: 320, engagementRate: 0.7, bounceRate: 0.3, keyEvents: 9 },
      { path: "/features", sessions: 140, engagementRate: 0.25, bounceRate: 0.75, keyEvents: 0 },
    ],
    devices: [
      { device: "mobile", sessions: 2200 },
      { device: "desktop", sessions: 1400 },
    ],
    funnel: [
      { step: "Page view", users: users.current },
      { step: "View pricing", users: 742 },
      { step: "Start trial", users: 54 },
      { step: "Form submit", users: 63 },
    ],
    utm: [
      { source: "facebook", medium: "paid", campaign: "sas-lead-gen-oct", sessions: 410, keyEvents: 22 },
      { source: "instagram", medium: "social", campaign: "reels-oct", sessions: 120, keyEvents: 4 },
      { source: "linkedin", medium: "social", campaign: "founder-posts", sessions: 64, keyEvents: 2 },
    ],
    channels: [
      { channel: "Organic Search", sessions: 1500, keyEvents: 30 },
      { channel: "Direct", sessions: 900, keyEvents: 12 },
      { channel: "Paid Social", sessions: 410, keyEvents: 22 },
      { channel: "Organic Social", sessions: 184, keyEvents: 6 },
      { channel: "Referral", sessions: 120, keyEvents: 3 },
    ],
    excludedTestWindow: false,
  };
  const q = (key: string, clicks: number, impressions: number, position: number) => ({ key, clicks, impressions, ctr: clicks / impressions, position });
  const gsc: GscData = {
    totals: {
      clicks: m(1.9, 1.18),
      impressions: m(265, 1.12),
      ctr: ratio(0.007, 0.0075),
      position: ratio(8.5, 9.1),
    },
    queries: [q("sales automation suite", 12, 320, 8.1), q("indiamart crm integration", 9, 210, 6.3), q("whatsapp crm india", 7, 180, 7.2), q("crm with gst quotation", 6, 165, 8.9), q("crm for manufacturers", 6, 140, 12.4)],
    pages: [q("https://example.com/", 18, 420, 7.6), q("https://example.com/pricing", 12, 310, 8.0), q("https://example.com/blog/indiamart-crm-integration", 6, 220, 10.1)],
    pageQuery: [{ page: "https://example.com/blog/indiamart-crm-integration", query: "indiamart crm integration", clicks: 6, impressions: 200, ctr: 0.03, position: 6.1 }],
    window: { start: w.start, end: w.end },
  };
  const daily = [["DAILY", "Spend (Adspirer)", "Lead-form leads"], ...dates.map((d, i) => [d, String(300 + (i % 5) * 40), String(2 + (i % 3))])];
  const paid = parsePaidSheet(
    [
      ["CAMPAIGNS", "Spend", "Lead-form leads", "Status"],
      ["SAS – Lead Gen – Oct", "4320", "38", "Active"],
      ["Gujarat test", "2057", "13", "Paused"],
      [],
      ...daily,
    ],
    w,
    { cplBenchmark: 98.57, cplBenchmarkLabel: "example benchmark" },
  );
  const content: ContentAudit = {
    posts: [
      { title: "CRM with IndiaMART integration: capture every lead automatically", slug: "indiamart-crm-integration", focusKeyword: "indiamart crm integration", seoTitle: "", seoDescription: "Connect IndiaMART to your CRM.", imagesWithoutAlt: 2, internalLinks: 3 },
      { title: "WhatsApp automation for B2B follow-ups", slug: "whatsapp-automation-b2b-sales-follow-ups", focusKeyword: "", seoTitle: "WhatsApp automation for B2B sales", seoDescription: "", imagesWithoutAlt: 0, internalLinks: 0 },
      { title: "GST quotation in your CRM", slug: "gst-quotation-crm", focusKeyword: "crm with gst quotation", seoTitle: "GST quotation in your CRM", seoDescription: "Create GST-ready quotations from a CRM deal in one click and send them on WhatsApp or email to close faster.", imagesWithoutAlt: 1, internalLinks: 2 },
    ],
  };
  const blog = buildBlogRows(content, gsc, ga, cfg.blogPathPrefix);
  return {
    days: range.days,
    window: { start: w.start, end: w.end },
    generatedAt: new Date().toISOString(),
    fixture: true,
    siteName: cfg.siteName || "Example site",
    siteUrl: cfg.siteUrl,
    serviceAccountEmail: "insights@example-project.iam.gserviceaccount.com",
    ga: { status: "ok", data: ga },
    gsc: { status: "ok", data: gsc },
    paid: { status: "ok", data: paid },
    formSubmissions: m(2.2, 1.09),
    blog,
    suggestions: buildSuggestions(ga, gsc, paid, content, cfg),
  };
}
