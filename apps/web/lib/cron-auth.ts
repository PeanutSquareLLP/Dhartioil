import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

/** Constant-time string compare (utf8). Different lengths return false without leaking position. */
export function safeSecretEqual(provided: string | null | undefined, expected: string): boolean {
  if (typeof provided !== "string") return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    // Still do a compare of equal-length buffers so timing does not depend on where they differ.
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

/**
 * Authorise a cron call that sends `x-cron-secret: CRON_SECRET`.
 *
 * - Production: CRON_SECRET is required (503 if unset) and must match (403).
 * - Non-production with CRON_SECRET set: it must match.
 * - Non-production with CRON_SECRET unset: a signed-in ADMIN session may trigger the job
 *   (manual queue drain while developing). This fallback never applies in production.
 *
 * Returns null when authorised, otherwise the error response to return.
 */
export async function authorizeCronRequest(req: Request): Promise<NextResponse | null> {
  const expected = process.env.CRON_SECRET?.trim();
  const secret = req.headers.get("x-cron-secret");
  const isProd = process.env.NODE_ENV === "production";

  if (expected) {
    return safeSecretEqual(secret, expected) ? null : NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (isProd) {
    return NextResponse.json({ error: "CRON_SECRET must be set in production" }, { status: 503 });
  }
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
