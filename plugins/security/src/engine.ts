import { matchBadUserAgent } from "./bots";
import { compileIpList, ipInList, parseIp, type Cidr } from "./ip";
import { hitRateLimit, matchRule } from "./rate-limit";
import type { Decision, RequestInfo, SecuritySettings } from "./types";

type Compiled = { allow: Cidr[]; block: Cidr[]; countries: Set<string> };
const cache = new WeakMap<SecuritySettings, Compiled>();

function compile(s: SecuritySettings): Compiled {
  let c = cache.get(s);
  if (!c) {
    c = { allow: compileIpList(s.allowIps), block: compileIpList(s.blockIps), countries: new Set(s.countries) };
    cache.set(s, c);
  }
  return c;
}

export function isProtectedPath(path: string, s: SecuritySettings): boolean {
  return s.protectedPaths.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`));
}

/**
 * Decide what to do with one request. Order: allowlist → blocklist → (unless
 * protected path) bad bot → country → rate limit. In monitor mode every block
 * becomes "log".
 */
export function evaluateRequest(req: RequestInfo, s: SecuritySettings): Decision {
  if (!s.enabled) return { action: "allow" };
  const c = compile(s);
  const ip = req.ip ? parseIp(req.ip) : null;
  const act = s.mode === "enforce" ? "block" : "log";

  if (ip && ipInList(ip, c.allow)) return { action: "allow" };
  if (ip && ipInList(ip, c.block)) return { action: act, reason: "ip_block", detail: "IP is on the blocklist" };

  if (isProtectedPath(req.path, s)) return { action: "allow" };

  if (s.blockBadBots) {
    const hit = matchBadUserAgent(req.userAgent, s.extraBadUserAgents);
    if (hit) return { action: act, reason: "bad_bot", detail: `User agent matched "${hit}"` };
  }

  if (s.countryMode !== "off" && c.countries.size > 0 && req.country) {
    const listed = c.countries.has(req.country.toUpperCase());
    if ((s.countryMode === "block" && listed) || (s.countryMode === "allow" && !listed)) {
      return { action: act, reason: "country", detail: `Country ${req.country}` };
    }
  }

  if (s.rateLimitEnabled && req.ip) {
    const rule = matchRule(req.path, s.rateLimits);
    if (rule) {
      const r = hitRateLimit(req.ip, rule);
      if (r.limited) {
        return { action: act, reason: "rate_limit", detail: `${rule.max} per ${rule.windowSeconds}s on ${rule.path}`, retryAfter: r.retryAfter };
      }
    }
  }
  return { action: "allow" };
}

/** Headers to add to every response, from the settings toggles. */
export function securityHeaders(s: SecuritySettings, isHttps: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  if (!s.enabled) return out;
  const h = s.headers;
  if (h.hsts && isHttps && h.hstsMaxAge > 0) out["Strict-Transport-Security"] = `max-age=${h.hstsMaxAge}; includeSubDomains`;
  if (h.frameOptions !== "off") out["X-Frame-Options"] = h.frameOptions;
  if (h.noSniff) out["X-Content-Type-Options"] = "nosniff";
  if (h.referrerPolicy) out["Referrer-Policy"] = h.referrerPolicy;
  if (h.permissionsPolicy) out["Permissions-Policy"] = h.permissionsPolicy;
  return out;
}
