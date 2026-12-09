import { NextResponse } from "next/server";

import { submitContact } from "@/lib/forms/submit-contact";
import { getClientIpFromRequest } from "@/lib/forms/spam-guard";
import { readLeadTrackingFromRequest } from "@/lib/tracking/lead-tracking.server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const ipAddress = getClientIpFromRequest(req);
    const tracking = readLeadTrackingFromRequest(req, ipAddress);
    const result = await submitContact(body, ipAddress, { tracking });

    if (!result.ok) {
      if (result.code === "rate_limit") {
        return NextResponse.json({ error: result.message }, { status: 429 });
      }
      if (result.code === "recaptcha") {
        return NextResponse.json({ error: result.message }, { status: 400 });
      }
      if (result.code === "honeypot") {
        return NextResponse.json({ error: result.message }, { status: 400 });
      }
      if (result.code === "server") {
        return NextResponse.json({ error: result.message }, { status: 500 });
      }
      return NextResponse.json({ error: result.message, details: result.details }, { status: 400 });
    }

    return NextResponse.json(
      { ok: true, eventId: result.eventId, emailWarnings: result.emailWarnings },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/forms/contact]", err);
    return NextResponse.json(
      { error: "Unable to process your request. Please try again." },
      { status: 500 },
    );
  }
}
