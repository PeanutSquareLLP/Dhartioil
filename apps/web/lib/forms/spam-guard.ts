import type { PrismaClient } from "@repo/db";

/** Allow 5 submissions per sliding window per IP (consultation + contact combined). */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

const LOOPBACK_STORAGE_KEYS = ["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost"] as const;

export function isHoneypotTriggered(website?: string): boolean {
  return Boolean(website?.trim());
}

/** Skip rate limiting in development only. Production counts every address, including loopback. */
export function shouldSkipRateLimit(ipAddress: string | null | undefined): boolean {
  if (process.env.NODE_ENV === "development") return true;
  if (process.env.FORM_RATE_LIMIT_DISABLED === "1") return true;
  return false;
}

function ipKeysForRateLimit(ipAddress: string): string[] {
  const ip = ipAddress.trim();
  if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") {
    return [...LOOPBACK_STORAGE_KEYS];
  }
  return [ip];
}

/**
 * Returns true when the IP has reached the submission cap in the sliding window.
 */
export async function isRateLimited(
  ipAddress: string | null | undefined,
  db: PrismaClient,
): Promise<boolean> {
  if (shouldSkipRateLimit(ipAddress)) {
    return false;
  }

  if (!ipAddress?.trim()) {
    return false;
  }

  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const ipKeys = ipKeysForRateLimit(ipAddress);

  const count = await db.formSubmission.count({
    where: {
      ipAddress: { in: ipKeys },
      createdAt: { gte: since },
    },
  });

  const limited = count >= RATE_LIMIT_MAX;

  if (limited) {
    console.warn("[rate-limit] submission blocked", {
      ipAddress: ipAddress.trim(),
      count,
      max: RATE_LIMIT_MAX,
      windowMs: RATE_LIMIT_WINDOW_MS,
    });
  }

  return limited;
}

function firstIp(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const candidate = value.includes(",") ? value.split(",")[0]?.trim() : value;
  return candidate || null;
}

function trustedProxyHops(): number {
  const raw = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10);
  return Number.isFinite(raw) && raw >= 1 && raw <= 10 ? raw : 1;
}

/**
 * Pick the X-Forwarded-For entry added by our own proxy, counting from the right.
 * Entries further left are supplied by the client and can be forged.
 * TRUSTED_PROXY_HOPS (default 1) = number of proxies we run in front of Next.js.
 */
function trustedForwardedIp(raw: string | null | undefined): string | null {
  const parts = (raw ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return null;
  const index = Math.max(0, parts.length - trustedProxyHops());
  return parts[index] ?? null;
}

/**
 * Client IP for rate limits, lead records and API logs.
 * 1. Vercel or Cloudflare: use the address the platform sets.
 * 2. Self-hosted (nginx): prefer X-Real-IP, which nginx sets from $remote_addr.
 * 3. Otherwise the rightmost trusted X-Forwarded-For hop (never the client-controlled first entry).
 * Server requirement: nginx must set `proxy_set_header X-Real-IP $remote_addr;`.
 * A missing address is left empty so a real visitor is not rejected.
 */
export function extractClientIp(headers: Headers): string | null {
  if (process.env.VERCEL) {
    const vercelIp = firstIp(headers.get("x-vercel-forwarded-for")) ?? firstIp(headers.get("x-real-ip"));
    if (vercelIp) return normalizeIpForStorage(vercelIp);
  }

  if (headers.get("cf-ray")) {
    const cfIp = firstIp(headers.get("cf-connecting-ip"));
    if (cfIp) return normalizeIpForStorage(cfIp);
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && !realIp.includes(",")) return normalizeIpForStorage(realIp);

  const forwarded = trustedForwardedIp(headers.get("x-forwarded-for"));
  if (forwarded) return normalizeIpForStorage(forwarded);

  return null;
}

export function getClientIpFromRequest(req: Request): string | null {
  return extractClientIp(req.headers);
}

function normalizeIpForStorage(ip: string): string {
  if (ip === "::1" || ip === "::ffff:127.0.0.1" || ip.startsWith("::ffff:127.")) {
    return "127.0.0.1";
  }
  if (ip.startsWith("[") && ip.endsWith("]")) {
    return normalizeIpForStorage(ip.slice(1, -1));
  }
  return ip;
}
