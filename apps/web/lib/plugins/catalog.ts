import fs from "node:fs";
import path from "node:path";

export const PLUGIN_IDS = [
  "recaptcha",
  "consent",
  "meta-capi",
  "marketing",
  "home-popup",
  "job-desk",
  "insights",
  "ai-visibility",
  "security",
  "zernio",
  "google-jobs",
  "tawk",
] as const;

export type PluginId = (typeof PLUGIN_IDS)[number];

export type PluginIconName =
  | "ShieldCheck"
  | "Cookie"
  | "Send"
  | "ChartColumn"
  | "AppWindow"
  | "Briefcase"
  | "MessageCircle"
  | "Bot";

export type PluginCatalogEntry = {
  id: PluginId;
  name: string;
  packageName: string;
  description: string;
  iconName: PluginIconName;
  settingsHref: string;
  category: string;
};

export const PLUGIN_CATALOG: PluginCatalogEntry[] = [
  {
    id: "recaptcha",
    name: "Google reCAPTCHA",
    packageName: "@peanutsquare/plugin-recaptcha",
    description: "Checks contact and application forms with Google reCAPTCHA v2 or v3.",
    iconName: "ShieldCheck",
    settingsHref: "/admin/recaptcha-settings",
    category: "Security",
  },
  {
    id: "consent",
    name: "Cookie consent",
    packageName: "@peanutsquare/plugin-consent",
    description: "Shows a cookie banner and stores analytics and marketing choices.",
    iconName: "Cookie",
    settingsHref: "/admin/cookie-consent",
    category: "Privacy",
  },
  {
    id: "meta-capi",
    name: "Meta Conversions API",
    packageName: "@peanutsquare/plugin-meta-capi",
    description: "Sends lead and page events to Meta from the server.",
    iconName: "Send",
    settingsHref: "/admin/meta-capi",
    category: "Analytics",
  },
  {
    id: "marketing",
    name: "Marketing tracker",
    packageName: "@peanutsquare/plugin-marketing",
    description: "Records page views, UTM visits, and conversion events in the browser.",
    iconName: "ChartColumn",
    settingsHref: "/admin/marketing",
    category: "Analytics",
  },
  {
    id: "home-popup",
    name: "Home popup",
    packageName: "@peanutsquare/plugin-home-popup",
    description: "Shows a timed popup on the home page and collects a short lead form.",
    iconName: "AppWindow",
    settingsHref: "/admin/home-popup",
    category: "Engagement",
  },
  {
    id: "job-desk",
    name: "Job desk",
    packageName: "@peanutsquare/plugin-job-desk",
    description: "Lists open roles and takes career applications.",
    iconName: "Briefcase",
    settingsHref: "/admin/job-posts",
    category: "Recruitment",
  },
  {
    id: "insights",
    name: "Site insights",
    packageName: "@peanutsquare/plugin-insights",
    description: "Dashboard for GA4, Search Console, AI-assistant visits, Meta ads and blog posts, with tips from real data.",
    iconName: "ChartColumn",
    settingsHref: "/admin/insights/settings",
    category: "Analytics",
  },
  {
    id: "ai-visibility",
    name: "AI search visibility",
    packageName: "@peanutsquare/plugin-ai-visibility",
    description:
      "Checks buyer questions daily on ChatGPT, Gemini, Perplexity, Claude and Google AI Overviews, tracks brand rank, competitors and cited sources, and lists what to fix.",
    iconName: "Bot",
    settingsHref: "/admin/insights/ai-visibility",
    category: "Analytics",
  },
  {
    id: "security",
    name: "Security firewall",
    packageName: "@peanutsquare/plugin-security",
    description: "Blocks IPs and countries, rate-limits requests, stops known scanners, adds security headers and logs what it blocked.",
    iconName: "ShieldCheck",
    settingsHref: "/admin/security",
    category: "Security",
  },
  {
    id: "zernio",
    name: "Zernio social publishing",
    packageName: "@peanutsquare/plugin-zernio",
    description: "Connects Google Business Profile, Instagram, LinkedIn, Facebook, YouTube, X, TikTok and more through Zernio, with a social calendar to draft, approve and schedule posts.",
    iconName: "Send",
    settingsHref: "/admin/zernio",
    category: "Marketing",
  },
  {
    id: "google-jobs",
    name: "Google for Jobs",
    packageName: "@peanutsquare/plugin-google-jobs",
    description: "Adds JobPosting structured data to published job pages, lists jobs in the sitemap and can notify Google's Indexing API.",
    iconName: "Briefcase",
    settingsHref: "/admin/google-jobs",
    category: "Recruitment",
  },
  {
    id: "tawk",
    name: "Tawk.to live chat",
    packageName: "@peanutsquare/plugin-tawk",
    description: "Shows the Tawk.to chat widget on public pages. Property ID and widget ID are set in the admin.",
    iconName: "MessageCircle",
    settingsHref: "/admin/tawk",
    category: "Engagement",
  },
];

const PLUGIN_ID_SET = new Set<string>(PLUGIN_IDS);

export function isPluginId(value: string): value is PluginId {
  return PLUGIN_ID_SET.has(value);
}

export function resolveMonorepoRoot(): string {
  const cwd = process.cwd();
  const candidates = [cwd, path.resolve(cwd, ".."), path.resolve(cwd, "../..")];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "plugins", "recaptcha", "package.json"))) {
      return candidate;
    }
  }
  return path.resolve(cwd, "../..");
}

export function readPluginVersion(pluginId: PluginId): string {
  try {
    const pkgPath = path.join(resolveMonorepoRoot(), "plugins", pluginId, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version?: unknown };
    if (typeof pkg.version === "string" && pkg.version.trim()) {
      return pkg.version.trim();
    }
  } catch {
    // Fall through to the published default when the file cannot be read.
  }
  return "0.1.0";
}

export type PluginListItem = PluginCatalogEntry & { version: string };

export function readPluginList(): PluginListItem[] {
  return PLUGIN_CATALOG.map((plugin) => ({
    ...plugin,
    version: readPluginVersion(plugin.id),
  }));
}
