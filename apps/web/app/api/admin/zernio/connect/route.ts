import { NextResponse } from "next/server";
import { prisma } from "@repo/db";
import { isOAuthConnectPlatform } from "@peanutsquare/plugin-zernio/platforms";
import { requirePermission } from "@/lib/rbac";
import { getAppOrigin, getZernioClient, zernioCallbackUrl } from "@/lib/plugins/zernio-host";
import { ensureZernioTenantProfile } from "@/modules/zernio/zernio-profile-service";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    await requirePermission("social_accounts", "create");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const platform = searchParams.get("platform")?.trim().toLowerCase();
  if (!platform || !isOAuthConnectPlatform(platform)) {
    return NextResponse.json({ error: "Invalid or missing platform" }, { status: 400 });
  }

  try {
    const client = await getZernioClient();
    const { zernioProfileId } = await ensureZernioTenantProfile(prisma);
    const authUrl = await client.getConnectUrl(platform, zernioProfileId, zernioCallbackUrl());
    return NextResponse.redirect(authUrl);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Connect failed";
    return NextResponse.redirect(`${getAppOrigin()}/admin/accounts?error=${encodeURIComponent(msg)}`);
  }
}
