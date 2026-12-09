import { NextResponse } from "next/server";

import { authorizeCronRequest } from "@/lib/cron-auth";
import { kickOffVisibilityRun } from "@/lib/plugins/ai-visibility-host";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily AI visibility check. Call with `x-cron-secret: $CRON_SECRET`, e.g. from the server crontab:
 *   30 0 * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://sas.peanutsquare.com/api/cron/ai-visibility
 * (00:30 UTC = 06:00 IST). The run continues in the background; this returns 202 at once.
 */
export async function POST(req: Request): Promise<NextResponse> {
  const denied = await authorizeCronRequest(req);
  if (denied) return denied;
  try {
    const result = await kickOffVisibilityRun("cron");
    return NextResponse.json(result, { status: result.started ? 202 : 409 });
  } catch (e) {
    console.error("[ai-visibility] cron failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ started: false, message: "Could not start the run." }, { status: 500 });
  }
}
