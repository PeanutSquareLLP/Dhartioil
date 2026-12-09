import { NextResponse } from "next/server";

import { getHomePopupPublicConfig } from "@/lib/forms/home-popup-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const config = await getHomePopupPublicConfig();
    if (!config) {
      return NextResponse.json({ enabled: false });
    }
    return NextResponse.json(config);
  } catch (err) {
    console.error("[home-popup-config]", err);
    return NextResponse.json({ enabled: false });
  }
}
