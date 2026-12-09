import { NextResponse } from "next/server";
import { prisma } from "@repo/db";
import { requirePermission } from "@/lib/rbac";
import { getAppOrigin } from "@/lib/plugins/zernio-host";
import { syncZernioSocialAccounts } from "@/modules/zernio/zernio-profile-service";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    await requirePermission("social_accounts", "create");
  } catch {
    const login = new URL("/login", getAppOrigin());
    login.searchParams.set("callbackUrl", "/admin/accounts");
    return NextResponse.redirect(login);
  }

  const { searchParams } = new URL(req.url);
  const err = searchParams.get("error") ?? searchParams.get("error_description");
  const connected = searchParams.get("connected");
  if (err) {
    return NextResponse.redirect(`${getAppOrigin()}/admin/accounts?error=${encodeURIComponent(err)}`);
  }

  try {
    await syncZernioSocialAccounts(prisma);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sync_failed";
    return NextResponse.redirect(`${getAppOrigin()}/admin/accounts?error=${encodeURIComponent(msg)}`);
  }

  return NextResponse.redirect(
    `${getAppOrigin()}/admin/accounts?connected=${encodeURIComponent(connected?.slice(0, 32) || "1")}`,
  );
}
