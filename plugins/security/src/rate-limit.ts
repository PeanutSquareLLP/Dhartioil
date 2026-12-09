import type { RateLimitRule } from "./types";

/**
 * Fixed-window counter per (rule, ip), held in process memory. Fine for a
 * single PM2 fork instance. With several instances each keeps its own count.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 30_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  if (buckets.size > 100_000) buckets.clear();
}

/** Most specific rule wins (longest prefix); "*" is the fallback. */
export function matchRule(path: string, rules: RateLimitRule[]): RateLimitRule | null {
  let best: RateLimitRule | null = null;
  for (const r of rules) {
    if (r.path === "*") {
      if (!best) best = r;
      continue;
    }
    if (path === r.path || path.startsWith(r.path.endsWith("/") ? r.path : `${r.path}/`) || path.startsWith(`${r.path}?`)) {
      if (!best || best.path === "*" || r.path.length > best.path.length) best = r;
    }
  }
  return best;
}

export function hitRateLimit(ip: string, rule: RateLimitRule, now = Date.now()): { limited: boolean; retryAfter: number; remaining: number } {
  sweep(now);
  const key = `${rule.path}|${ip}`;
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + rule.windowSeconds * 1000 };
    buckets.set(key, b);
  }
  b.count += 1;
  const retryAfter = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
  return { limited: b.count > rule.max, retryAfter, remaining: Math.max(0, rule.max - b.count) };
}

export function resetRateLimits() {
  buckets.clear();
}
