import type { RateLimitRule, SecuritySettings } from "./types";

/**
 * Safe defaults: the plugin is OFF, and when switched on it starts in monitor
 * mode (logs, never blocks). Admin and auth paths are protected from country,
 * bot and rate rules so an admin cannot be locked out by a wrong setting.
 */
export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  enabled: false,
  mode: "monitor",
  allowIps: [],
  blockIps: [],
  countryMode: "off",
  countries: [],
  rateLimitEnabled: true,
  rateLimits: [
    { path: "/api/forms", max: 10, windowSeconds: 60 },
    { path: "/api/v1", max: 120, windowSeconds: 60 },
    { path: "/login", max: 20, windowSeconds: 60 },
    { path: "*", max: 300, windowSeconds: 60 },
  ],
  blockBadBots: false,
  extraBadUserAgents: [],
  protectedPaths: ["/admin", "/api/admin", "/api/auth", "/login", "/en/login"],
  headers: {
    hsts: false,
    hstsMaxAge: 31536000,
    frameOptions: "off",
    noSniff: false,
    referrerPolicy: "",
    permissionsPolicy: "",
    hidePoweredBy: false,
  },
  logRetention: 500,
};

function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === "string") return v.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
  return [];
}

function bool(v: unknown, fallback: boolean): boolean {
  if (typeof v === "boolean") return v;
  if (v === "on" || v === "true" || v === "1") return true;
  if (v === "false" || v === "0" || v === "off") return false;
  return fallback;
}

function int(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Parse "path max windowSeconds" lines, or an array of rule objects. */
export function parseRateLimits(v: unknown): RateLimitRule[] {
  const rows: RateLimitRule[] = [];
  const raw: unknown[] = Array.isArray(v)
    ? v
    : typeof v === "string"
      ? v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      : [];
  for (const r of raw) {
    if (typeof r === "string") {
      const [path, max, win] = r.split(/\s+/);
      if (!path) continue;
      rows.push({ path, max: int(max, 60, 1, 100000), windowSeconds: int(win, 60, 1, 86400) });
    } else if (r && typeof r === "object") {
      const o = r as Record<string, unknown>;
      if (typeof o.path !== "string" || !o.path) continue;
      rows.push({ path: o.path, max: int(o.max, 60, 1, 100000), windowSeconds: int(o.windowSeconds, 60, 1, 86400) });
    }
  }
  return rows.slice(0, 50);
}

/** Merge partial/form input over defaults. Unknown keys are ignored (no mass assignment). */
export function parseSecuritySettings(input: Record<string, unknown> | null | undefined): SecuritySettings {
  const d = DEFAULT_SECURITY_SETTINGS;
  const i = input ?? {};
  const h = (i.headers && typeof i.headers === "object" ? i.headers : {}) as Record<string, unknown>;
  const pick = (k: string) => (k in h ? h[k] : i[`headers.${k}`]);
  const fo = String(pick("frameOptions") ?? d.headers.frameOptions);
  const cm = String(i.countryMode ?? d.countryMode);
  return {
    enabled: bool(i.enabled, d.enabled),
    mode: i.mode === "enforce" ? "enforce" : "monitor",
    allowIps: list(i.allowIps ?? d.allowIps).slice(0, 500),
    blockIps: list(i.blockIps ?? d.blockIps).slice(0, 5000),
    countryMode: cm === "block" || cm === "allow" ? cm : "off",
    countries: list(i.countries ?? d.countries).map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)),
    rateLimitEnabled: bool(i.rateLimitEnabled, d.rateLimitEnabled),
    rateLimits: i.rateLimits === undefined ? d.rateLimits : parseRateLimits(i.rateLimits),
    blockBadBots: bool(i.blockBadBots, d.blockBadBots),
    extraBadUserAgents: list(i.extraBadUserAgents ?? d.extraBadUserAgents).slice(0, 200),
    protectedPaths: i.protectedPaths === undefined ? d.protectedPaths : list(i.protectedPaths),
    headers: {
      hsts: bool(pick("hsts"), d.headers.hsts),
      hstsMaxAge: int(pick("hstsMaxAge"), d.headers.hstsMaxAge, 0, 63072000),
      frameOptions: fo === "DENY" || fo === "SAMEORIGIN" ? fo : "off",
      noSniff: bool(pick("noSniff"), d.headers.noSniff),
      referrerPolicy: String(pick("referrerPolicy") ?? "").replace(/[^a-z-]/g, ""),
      permissionsPolicy: String(pick("permissionsPolicy") ?? "").replace(/[\r\n]/g, "").slice(0, 500),
      hidePoweredBy: bool(pick("hidePoweredBy"), d.headers.hidePoweredBy),
    },
    logRetention: int(i.logRetention, d.logRetention, 50, 5000),
  };
}

/** For HTML checkboxes: a missing checkbox means false. */
export function parseSecurityForm(form: Record<string, unknown>): SecuritySettings {
  const withBools: Record<string, unknown> = { ...form };
  for (const k of ["enabled", "rateLimitEnabled", "blockBadBots", "headers.hsts", "headers.noSniff", "headers.hidePoweredBy"]) {
    withBools[k] = form[k] === "on" || form[k] === "true";
  }
  if (typeof form.protectedPaths === "string") withBools.protectedPaths = form.protectedPaths;
  return parseSecuritySettings(withBools);
}
