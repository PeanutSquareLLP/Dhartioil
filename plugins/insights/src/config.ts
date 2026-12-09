/**
 * Insights plugin configuration.
 *
 * Every non-secret setting can be saved from the admin screen; when a field is
 * left empty the matching environment variable is used instead. The Google
 * service-account key is a secret and is only ever read from the environment
 * (GOOGLE_SERVICE_ACCOUNT_JSON).
 */

export type InsightsSettings = {
  siteName: string;
  siteUrl: string;
  ga4PropertyId: string;
  gscSiteUrl: string;
  dashboardSheetId: string;
  /** Tab in the dashboard sheet that holds the Meta ads blocks. */
  paidSheetTab: string;
  /** Path prefix of blog posts on this site, e.g. "/blog/". */
  blogPathPrefix: string;
  /** Regex (no slashes) matching the pricing page path. */
  pricingPathPattern: string;
  /** Comma-separated GA4 event names counted as trial sign-ups. */
  trialEvents: string;
  /** Comma-separated GA4 event names counted as leads. */
  leadEvents: string;
  /** Comma-separated GA4 event names counted as form submits (funnel). */
  formEvents: string;
  /** Meta cost-per-lead benchmark in INR (0 = no benchmark). */
  cplBenchmark: number;
  cplBenchmarkLabel: string;
  /** Comma-separated GA4 dateHour values (YYYYMMDDHH) to drop from key-event counts, e.g. test windows. */
  excludeDateHours: string;
};

export type SettingField = {
  key: keyof InsightsSettings;
  env: string;
  label: string;
  help: string;
  kind: "text" | "number";
  placeholder?: string;
};

export const INSIGHTS_SETTING_FIELDS: SettingField[] = [
  { key: "siteName", env: "INSIGHTS_SITE_NAME", label: "Site name", help: "Shown in the dashboard header.", kind: "text", placeholder: "SAS" },
  { key: "siteUrl", env: "NEXT_PUBLIC_SITE_URL", label: "Site URL", help: "Public URL of this site, used for links.", kind: "text", placeholder: "https://sas.peanutsquare.com" },
  { key: "ga4PropertyId", env: "GA4_PROPERTY_ID", label: "GA4 property ID", help: "Numeric ID from GA4 Admin → Property details (not the G- measurement ID).", kind: "text", placeholder: "123456789" },
  { key: "gscSiteUrl", env: "GSC_SITE_URL", label: "Search Console property", help: "Exactly as in Search Console, e.g. sc-domain:example.com or https://www.example.com/.", kind: "text", placeholder: "sc-domain:example.com" },
  { key: "dashboardSheetId", env: "DASHBOARD_SHEET_ID", label: "Dashboard sheet ID", help: "Google Sheet with a Meta ads tab. Leave empty if this site runs no paid ads.", kind: "text" },
  { key: "paidSheetTab", env: "INSIGHTS_PAID_SHEET_TAB", label: "Paid ads tab name", help: "Tab with CAMPAIGNS and DAILY blocks.", kind: "text", placeholder: "Paid ads" },
  { key: "blogPathPrefix", env: "INSIGHTS_BLOG_PREFIX", label: "Blog path prefix", help: "Where blog posts live on this site.", kind: "text", placeholder: "/blog/" },
  { key: "pricingPathPattern", env: "INSIGHTS_PRICING_PATTERN", label: "Pricing page pattern", help: "Regular expression for the pricing page path.", kind: "text", placeholder: "^(/en)?/pricing" },
  { key: "trialEvents", env: "INSIGHTS_TRIAL_EVENTS", label: "Trial sign-up events", help: "GA4 event names, comma-separated.", kind: "text", placeholder: "sign_up,start_trial,StartTrial" },
  { key: "leadEvents", env: "INSIGHTS_LEAD_EVENTS", label: "Lead events", help: "GA4 event names, comma-separated.", kind: "text", placeholder: "generate_lead,Lead" },
  { key: "formEvents", env: "INSIGHTS_FORM_EVENTS", label: "Form submit events", help: "GA4 event names, comma-separated.", kind: "text", placeholder: "form_submit,generate_lead,Lead" },
  { key: "cplBenchmark", env: "INSIGHTS_CPL_BENCHMARK", label: "Cost-per-lead benchmark (₹)", help: "0 turns the benchmark off.", kind: "number", placeholder: "0" },
  { key: "cplBenchmarkLabel", env: "INSIGHTS_CPL_BENCHMARK_LABEL", label: "Benchmark label", help: "Where the benchmark comes from.", kind: "text" },
  { key: "excludeDateHours", env: "INSIGHTS_EXCLUDE_DATE_HOURS", label: "Exclude test hours", help: "GA4 dateHour values (YYYYMMDDHH), comma-separated, dropped from event counts.", kind: "text", placeholder: "2026101015,2026101016" },
];

export const INSIGHTS_DEFAULTS: InsightsSettings = {
  siteName: "",
  siteUrl: "",
  ga4PropertyId: "",
  gscSiteUrl: "",
  dashboardSheetId: "",
  paidSheetTab: "Paid ads",
  blogPathPrefix: "/blog/",
  pricingPathPattern: "^(/en)?/pricing",
  trialEvents: "sign_up,start_trial,StartTrial",
  leadEvents: "generate_lead,Lead",
  formEvents: "form_submit,generate_lead,Lead",
  cplBenchmark: 0,
  cplBenchmarkLabel: "",
  excludeDateHours: "",
};

export type ResolvedInsightsConfig = InsightsSettings & {
  /** Where each value came from, for the settings screen. */
  origin: Record<keyof InsightsSettings, "saved" | "env" | "default">;
};

/** Saved admin values win, then env, then defaults. */
export function resolveInsightsConfig(
  saved: Partial<InsightsSettings> | null | undefined,
  env: Record<string, string | undefined> = process.env,
): ResolvedInsightsConfig {
  const out = { ...INSIGHTS_DEFAULTS } as InsightsSettings;
  const origin = {} as ResolvedInsightsConfig["origin"];
  for (const f of INSIGHTS_SETTING_FIELDS) {
    const s = saved?.[f.key];
    const e = env[f.env]?.trim();
    const target = out as Record<string, string | number>;
    if (s !== undefined && s !== null && String(s).trim() !== "" && !(f.kind === "number" && Number(s) === 0 && e)) {
      target[f.key] = f.kind === "number" ? Number(s) || 0 : String(s).trim();
      origin[f.key] = "saved";
    } else if (e) {
      target[f.key] = f.kind === "number" ? Number(e) || 0 : e;
      origin[f.key] = "env";
    } else origin[f.key] = "default";
  }
  out.ga4PropertyId = out.ga4PropertyId.replace(/^properties\//, "");
  return { ...out, origin };
}

/** Normalise a submitted settings form (FormData or plain object). */
export function parseInsightsSettings(input: Record<string, unknown>): Partial<InsightsSettings> {
  const out: Record<string, string | number> = {};
  for (const f of INSIGHTS_SETTING_FIELDS) {
    const raw = input[f.key];
    if (raw === undefined || raw === null) continue;
    const v = String(raw).trim().slice(0, 500);
    if (f.kind === "number") out[f.key] = v === "" ? 0 : Math.max(0, Number(v) || 0);
    else out[f.key] = v;
  }
  return out as Partial<InsightsSettings>;
}

export const list = (csv: string) =>
  csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
