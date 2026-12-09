export type RangeDays = 7 | 28 | 90;

/** Inclusive YYYY-MM-DD window plus the previous period of the same length. */
export type ReportWindow = {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
};

/** Preset (`days`) or an explicit custom range (`from`/`to`). */
export type InsightsRange = {
  days: RangeDays | null;
  from: string | null;
  to: string | null;
};

export type SourceResult<T> =
  | { status: "ok"; data: T }
  | { status: "missing"; missing: string[] }
  | { status: "error"; message: string; hint?: string };

export type Metric = { current: number; previous: number; series?: number[] };

export type GaData = {
  totals: {
    activeUsers: Metric;
    sessions: Metric;
    engagementRate: Metric;
    avgSessionDuration: Metric;
    bounceRate: Metric;
    pagesPerSession: Metric;
  };
  trials: Metric;
  leads: Metric;
  keyEvents: { name: string; current: number; previous: number }[];
  topPages: { path: string; views: number; users: number; avgTime: number }[];
  aiReferrals: { source: string; sessions: number; previous: number; engaged: number; keyEvents: number }[];
  aiTotal: Metric;
  landingPages: { path: string; sessions: number; engagementRate: number; bounceRate: number; keyEvents: number }[];
  devices: { device: string; sessions: number }[];
  funnel: { step: string; users: number }[];
  utm: { source: string; medium: string; campaign: string; sessions: number; keyEvents: number }[];
  channels: { channel: string; sessions: number; keyEvents: number }[];
  excludedTestWindow: boolean;
};

export type GscRow = { key: string; clicks: number; impressions: number; ctr: number; position: number };

export type GscData = {
  totals: { clicks: Metric; impressions: Metric; ctr: Metric; position: Metric };
  queries: GscRow[];
  pages: GscRow[];
  pageQuery: { page: string; query: string; clicks: number; impressions: number; ctr: number; position: number }[];
  window: { start: string; end: string };
};

export type PaidData = {
  benchmark: number;
  benchmarkLabel: string;
  campaigns: { name: string; status: string; spend: number; leads: number; cpl: number | null }[];
  range: { spend: number; leads: number; cpl: number | null; startTrial: number; pixelLead: number };
  previous: { spend: number; leads: number; cpl: number | null };
  series: { spend: number[]; leads: number[] };
  daysWithData: number;
};

export type BlogRow = {
  title: string;
  slug: string;
  url: string;
  focusKeyword: string;
  views: number | null;
  avgTime: number | null;
  sessions: number | null;
  keyEvents: number | null;
  pageClicks: number;
  pageImpressions: number;
  kwPosition: number | null;
};

/** Facts about published content the host app reads from its own database. */
export type ContentAudit = {
  posts: {
    title: string;
    slug: string;
    focusKeyword: string;
    seoTitle: string;
    seoDescription: string;
    imagesWithoutAlt: number;
    internalLinks: number;
  }[];
};

export type Suggestion = {
  severity: "high" | "medium" | "low";
  area: string;
  title: string;
  text: string;
  items?: string[];
};

export type InsightsPayload = {
  /** Null when the user picked a custom start and end. */
  days: RangeDays | null;
  window: { start: string; end: string };
  generatedAt: string;
  fixture: boolean;
  siteName: string;
  siteUrl: string;
  serviceAccountEmail: string | null;
  ga: SourceResult<GaData>;
  gsc: SourceResult<GscData>;
  paid: SourceResult<PaidData>;
  formSubmissions: Metric;
  blog: BlogRow[];
  suggestions: Suggestion[];
};

/** Hooks the host app provides; keeps the plugin free of any DB/ORM code. */
export type InsightsHost = {
  countFormSubmissions?: (w: { start: Date; end: Date; prevStart: Date; prevEnd: Date; days: string[] }) => Promise<Metric>;
  loadContent?: () => Promise<ContentAudit>;
};
