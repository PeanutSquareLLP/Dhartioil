import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Legacy public CV URLs are rewritten here before Next serves public/. */
export function GET() {
  return new NextResponse(null, {
    status: 404,
    headers: {
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
