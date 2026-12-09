import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024;
let windowStart = 0;
let logged = 0;

/** Receives Content-Security-Policy reports and logs a trimmed summary (max 60 per minute). */
export async function POST(req: Request) {
  try {
    const text = (await req.text()).slice(0, MAX_BYTES);
    const now = Date.now();
    if (now - windowStart > 60_000) {
      windowStart = now;
      logged = 0;
    }
    if (logged < 60) {
      logged += 1;
      const parsed = JSON.parse(text) as { "csp-report"?: Record<string, unknown> };
      const r = parsed["csp-report"] ?? {};
      console.warn("[csp-report]", {
        directive: r["violated-directive"] ?? r["effective-directive"],
        blocked: r["blocked-uri"],
        page: r["document-uri"],
      });
    }
  } catch {
    // ignore malformed reports
  }
  return new NextResponse(null, { status: 204 });
}
