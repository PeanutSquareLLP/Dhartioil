/**
 * In-process fixed-window rate limit for /api/v1 (SEC-07).
 *
 * Defaults: 120 requests per minute per API key, and 240 per minute per client IP
 * (an IP can carry several keys). Tune with env:
 *   API_RATE_LIMIT_PER_KEY   (default 120, 0 = off)
 *   API_RATE_LIMIT_PER_IP    (default 240, 0 = off)
 *   API_RATE_LIMIT_WINDOW_MS (default 60000)
 * Counters live in memory per server process, so with N processes the effective
 * ceiling is N x the limit. That is intentional: it stops floods without needing Redis.
 */

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();
let lastSweep = 0;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function hit(key: string, max: number, windowMs: number, now: number): { ok: boolean; resetAt: number } {
  const row = windows.get(key);
  if (!row || row.resetAt <= now) {
    const resetAt = now + windowMs;
    windows.set(key, { count: 1, resetAt });
    return { ok: true, resetAt };
  }
  row.count += 1;
  return { ok: row.count <= max, resetAt: row.resetAt };
}

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, row] of windows) {
    if (row.resetAt <= now) windows.delete(key);
  }
}

export function checkApiRateLimit(
  apiKeyId: string,
  ip: string | null | undefined,
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  if (process.env.API_RATE_LIMIT_DISABLED === "1") return { ok: true };
  const perKey = envInt("API_RATE_LIMIT_PER_KEY", 120);
  const perIp = envInt("API_RATE_LIMIT_PER_IP", 240);
  const windowMs = Math.max(1000, envInt("API_RATE_LIMIT_WINDOW_MS", 60_000));
  const now = Date.now();
  sweep(now);

  const results: { ok: boolean; resetAt: number }[] = [];
  if (perKey > 0) results.push(hit(`key:${apiKeyId}`, perKey, windowMs, now));
  if (perIp > 0 && ip && ip !== "unknown") results.push(hit(`ip:${ip}`, perIp, windowMs, now));

  const blocked = results.filter((r) => !r.ok);
  if (!blocked.length) return { ok: true };
  const resetAt = Math.max(...blocked.map((r) => r.resetAt));
  return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
}
