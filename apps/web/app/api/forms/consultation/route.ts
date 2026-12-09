import { NextResponse } from "next/server";

import { getClientIpFromRequest } from "@/lib/forms/spam-guard";
import { submitConsultation } from "@/lib/forms/submit-consultation";
import { readLeadTrackingFromRequest } from "@/lib/tracking/lead-tracking.server";

export const runtime = "nodejs";

const ALLOWED_SOURCES = new Set(["hero-consultation", "contact-section"]);

function resolveSubmissionSource(body: Record<string, unknown>): string {
  const raw = body._submissionSource;
  if (typeof raw === "string" && (ALLOWED_SOURCES.has(raw) || /^page:\/[a-z0-9][a-z0-9/-]{0,100}$/.test(raw))) {
    return raw;
  }
  return "hero-consultation";
}

function stripInternalFields(body: Record<string, unknown>): Record<string, unknown> {
  const { _submissionSource: _, ...rest } = body;
  return rest;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const record = body as Record<string, unknown>;
    const source = resolveSubmissionSource(record);
    const ipAddress = getClientIpFromRequest(req);
    const tracking = readLeadTrackingFromRequest(req, ipAddress);
    const result = await submitConsultation(stripInternalFields(record), ipAddress, {
      source,
      tracking,
    });

    if (!result.ok) {
      if (result.code === "rate_limit") {
        return NextResponse.json({ error: result.message }, { status: 429 });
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
    console.error("[api/forms/consultation]", err);
    return NextResponse.json(
      { error: "Unable to process your request. Please try again." },
      { status: 500 },
    );
  }
}
