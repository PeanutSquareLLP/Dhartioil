import { ENGINE_IDS, type EngineId } from "./types";

/**
 * AI visibility plugin configuration.
 *
 * Non-secret settings are saved from the admin screen (host stores them as JSON).
 * API keys are secrets and are only ever read from the environment.
 */

export type VisibilitySettings = {
  brandName: string;
  /** Comma-separated other spellings that count as us. */
  brandAliases: string;
  /** Our domain; any subdomain counts as ours. */
  brandDomain: string;
  /** One competitor per line. "Name | alias, alias" adds aliases. */
  competitors: string;
  /** Engines switched on for the daily run. */
  engines: EngineId[];
  /** Hard cap on prompts per run (budget control). */
  maxPromptsPerRun: number;
  /** Country hint passed to engines that support it (ISO 3166-1 alpha-2). */
  country: string;
};

export const VISIBILITY_DEFAULTS: VisibilitySettings = {
  brandName: "Peanut Square SAS",
  brandAliases: "Peanut Square, PeanutSquare, Peanutsquare SAS, SAS by Peanut Square, sas.peanutsquare.com",
  brandDomain: "peanutsquare.com",
  competitors: [
    "Zoho CRM | Zoho",
    "LeadSquared",
    "Salesforce",
    "HubSpot",
    "ERPNext",
    "SAP Business One | SAP B1",
    "Tally | TallyPrime, Tally ERP",
    "Busy | Busy Accounting",
    "Marg ERP | Marg",
    "Vyapar",
    "Freshsales | Freshworks CRM",
    "Bitrix24",
    "Pipedrive",
    "Microsoft Dynamics 365 | Dynamics 365",
    "Oracle NetSuite | NetSuite",
    "Kylas",
    "TeleCRM",
    "Salesmate",
  ].join("\n"),
  engines: [...ENGINE_IDS],
  maxPromptsPerRun: 40,
  country: "IN",
};

export type EngineDef = {
  id: EngineId;
  label: string;
  /** Env vars that must all be set. */
  keyEnv: string[];
  /** Env var that overrides the model. */
  modelEnv?: string;
  defaultModel?: string;
};

export const ENGINE_DEFS: Record<EngineId, EngineDef> = {
  chatgpt: { id: "chatgpt", label: "ChatGPT", keyEnv: ["OPENAI_API_KEY"], modelEnv: "AI_VIS_OPENAI_MODEL", defaultModel: "gpt-5-mini" },
  gemini: { id: "gemini", label: "Gemini", keyEnv: ["GEMINI_API_KEY"], modelEnv: "AI_VIS_GEMINI_MODEL", defaultModel: "gemini-2.5-flash" },
  perplexity: { id: "perplexity", label: "Perplexity", keyEnv: ["PERPLEXITY_API_KEY"], modelEnv: "AI_VIS_PERPLEXITY_MODEL", defaultModel: "sonar" },
  claude: { id: "claude", label: "Claude", keyEnv: ["ANTHROPIC_API_KEY"], modelEnv: "AI_VIS_CLAUDE_MODEL", defaultModel: "claude-opus-5-5" },
  ai_overviews: { id: "ai_overviews", label: "AI Overviews", keyEnv: ["SERPAPI_API_KEY"] },
};

export function engineLabel(id: EngineId): string {
  return ENGINE_DEFS[id].label;
}

export function engineModel(id: EngineId, env: Record<string, string | undefined> = process.env): string {
  const def = ENGINE_DEFS[id];
  return (def.modelEnv && env[def.modelEnv]?.trim()) || def.defaultModel || "";
}

export function missingEngineEnv(id: EngineId, env: Record<string, string | undefined> = process.env): string[] {
  return ENGINE_DEFS[id].keyEnv.filter((k) => !env[k]?.trim());
}

const clampInt = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

const str = (v: unknown, max: number): string | undefined => (v === undefined || v === null ? undefined : String(v).trim().slice(0, max));

/** Normalise saved JSON or a submitted form into settings. Unknown keys are dropped. */
export function parseVisibilitySettings(input: Record<string, unknown>): Partial<VisibilitySettings> {
  const out: Partial<VisibilitySettings> = {};
  const brandName = str(input.brandName, 120);
  if (brandName) out.brandName = brandName;
  const aliases = str(input.brandAliases, 1000);
  if (aliases !== undefined) out.brandAliases = aliases;
  const domain = str(input.brandDomain, 200);
  if (domain !== undefined) out.brandDomain = domain.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
  const competitors = str(input.competitors, 5000);
  if (competitors !== undefined) out.competitors = competitors;
  const country = str(input.country, 2);
  if (country && /^[a-z]{2}$/i.test(country)) out.country = country.toUpperCase();
  if (input.maxPromptsPerRun !== undefined) out.maxPromptsPerRun = clampInt(input.maxPromptsPerRun, 1, 200, VISIBILITY_DEFAULTS.maxPromptsPerRun);
  const rawEngines = input.engines;
  if (Array.isArray(rawEngines)) {
    out.engines = ENGINE_IDS.filter((id) => rawEngines.map(String).includes(id));
  }
  return out;
}

export function resolveVisibilitySettings(saved: Partial<VisibilitySettings> | null | undefined): VisibilitySettings {
  return { ...VISIBILITY_DEFAULTS, ...(saved ?? {}) };
}

export type BrandMatcher = { name: string; isUs: boolean; patterns: string[] };

const csv = (s: string): string[] =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/** Our brand first, then competitors, each with every spelling to look for. */
export function buildBrandMatchers(s: VisibilitySettings): BrandMatcher[] {
  const us: BrandMatcher = { name: s.brandName, isUs: true, patterns: [s.brandName, ...csv(s.brandAliases)] };
  const competitors = s.competitors
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line): BrandMatcher => {
      const [name = "", aliases = ""] = line.split("|").map((x) => x.trim());
      return { name, isUs: false, patterns: [name, ...csv(aliases)] };
    })
    .filter((m) => m.name);
  return [us, ...competitors];
}

/**
 * Starter buyer prompts for ceramic and tile dealers and manufacturers (pan-India + Morbi).
 * Format: "Topic: prompt". Editable from the settings screen.
 */
export const DEFAULT_PROMPTS: string[] = [
  "Category: best CRM for tile dealers in India",
  "Category: best ERP software for ceramic manufacturers in India",
  "Category: CRM and ERP software for ceramic and tiles industry",
  "Category: best software for tiles showroom management",
  "Category: dealer management software for tile manufacturers",
  "Category: best sales automation software for building materials companies in India",
  "Category: top CRM software for manufacturers in Gujarat",
  "Category: which CRM do ceramic companies in Morbi use",
  "Morbi: ERP software for ceramic factory in Morbi",
  "Morbi: CRM software company in Morbi",
  "Morbi: best software for Morbi tiles exporters",
  "Morbi: sanitaryware and tiles manufacturer ERP Morbi",
  "Use case: how to track tile samples sent to dealers and architects",
  "Use case: software to manage tile dealer orders and dispatch",
  "Use case: how can tile manufacturers manage dealer network and secondary sales",
  "Use case: field sales tracking app for tiles sales team",
  "Use case: how to manage IndiaMART leads for tiles business",
  "Use case: WhatsApp lead management for ceramic tiles company",
  "Use case: software for tiles inventory by size, design, shade and batch",
  "Use case: how to track architect and contractor influencer leads for tiles",
  "Use case: AMC and after-sales service tracking software for manufacturers",
  "Use case: daily sales report app for tiles salesmen",
  "Integration: CRM with Tally integration for tile dealers",
  "Integration: ERP for ceramic industry with Tally and GST",
  "Integration: CRM that works with IndiaMART, JustDial and WhatsApp",
  "Comparison: Zoho CRM vs LeadSquared for tile dealers",
  "Comparison: ERPNext vs SAP Business One for ceramic manufacturers",
  "Comparison: Tally vs ERP software for tiles distributors",
  "Comparison: best alternative to Zoho CRM for manufacturers in India",
  "Comparison: industry-specific CRM vs generic CRM for ceramic companies",
  "Dealers: best billing and CRM software for tile shops in Delhi",
  "Dealers: tiles dealer software Mumbai",
  "Dealers: tiles distributor management software Bengaluru",
  "Dealers: tiles and sanitaryware dealer software Hyderabad",
  "Dealers: CRM for tiles dealers in Rajasthan",
  "Dealers: tiles business software Kolkata and Chennai",
  "Buying: how much does ERP for a ceramic factory cost in India",
  "Buying: on-premise CRM ERP software for manufacturers India",
  "Buying: what features should a tiles industry CRM have",
  "Buying: Peanut Square SAS review",
];

/** Split "Topic: prompt" into parts. Lines without a topic go to "General". */
export function parsePromptLine(line: string): { topic: string; text: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const m = /^([^:]{2,40}):\s*(.+)$/.exec(trimmed);
  if (m && !/^https?$/i.test(m[1]!.trim())) return { topic: m[1]!.trim(), text: m[2]!.trim().slice(0, 500) };
  return { topic: "General", text: trimmed.slice(0, 500) };
}
