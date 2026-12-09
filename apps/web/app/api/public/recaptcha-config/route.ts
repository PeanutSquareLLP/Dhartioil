import { NextResponse } from "next/server";

import { getRecaptchaPublicConfig } from "@/lib/recaptcha/settings";

export const runtime = "nodejs";

export async function GET() {
  try {
    const config = await getRecaptchaPublicConfig();
    return NextResponse.json(config);
  } catch (err) {
    console.error("[recaptcha-config]", err);
    return NextResponse.json({ enabled: false, version: "V3", siteKey: null });
  }
}
