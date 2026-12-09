/**
 * In-memory login throttling (per server process; resets on restart).
 *
 * Two independent buckets:
 * - per email: 5 failures in 10 min -> 60 s block (stops guessing one account)
 * - per client IP: 20 failures in 10 min -> 15 min block (stops one source spraying many accounts)
 * Tune the IP limit with LOGIN_IP_MAX_FAILURES / LOGIN_IP_BLOCK_MS.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;
const BLOCK_MS = 60 * 1000;

function envInt(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const IP_MAX_FAILURES = envInt("LOGIN_IP_MAX_FAILURES", 20);
const IP_BLOCK_MS = envInt("LOGIN_IP_BLOCK_MS", 15 * 60 * 1000);

type Bucket = { failures: number; windowStart: number; blockedUntil: number };

const buckets = new Map<string, Bucket>();

function emailKey(email: string): string {
  return `email:${email.trim().toLowerCase()}`;
}

function ipKey(ip: string): string {
  return `ip:${ip.trim()}`;
}

function blocked(key: string): boolean {
  const row = buckets.get(key);
  return Boolean(row && row.blockedUntil > Date.now());
}

function fail(key: string, max: number, blockMs: number): void {
  const now = Date.now();
  const row = buckets.get(key);
  if (!row || now - row.windowStart > WINDOW_MS) {
    buckets.set(key, { failures: 1, windowStart: now, blockedUntil: 0 });
    return;
  }
  row.failures += 1;
  if (row.failures >= max) {
    row.blockedUntil = now + blockMs;
    row.failures = 0;
    row.windowStart = now;
  }
}

/** Extract best-effort client IP from NextAuth's Request headers. */
export function extractLoginClientIp(headers?: Headers | null): string | null {
  if (!headers) return null;
  const direct =
    headers.get("x-vercel-forwarded-for") ||
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for");
  if (!direct) return null;
  const first = direct.split(",")[0]?.trim();
  return first || null;
}

/** True when this email (or, if given, this client IP) must wait before another password attempt. */
export function isLoginBlocked(email: string, ip?: string | null): boolean {
  if (blocked(emailKey(email))) return true;
  return Boolean(ip?.trim()) && blocked(ipKey(ip!));
}

export function recordLoginFailure(email: string, ip?: string | null): void {
  fail(emailKey(email), MAX_FAILURES, BLOCK_MS);
  if (ip?.trim()) fail(ipKey(ip), IP_MAX_FAILURES, IP_BLOCK_MS);
}

/** Successful login clears the email bucket only; the IP bucket expires on its own. */
export function clearLoginFailures(email: string): void {
  buckets.delete(emailKey(email));
}
