import { getMediaAssetByUrl } from "@repo/db";
import { NextResponse } from "next/server";
import { requireMediaAccess } from "@/lib/rbac";

export const runtime = "nodejs";

/** Resolve library alt/title for a stored media URL (used when post HTML omits `alt`). */
export async function GET(req: Request) {
  try {
    await requireMediaAccess("view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url).searchParams.get("url")?.trim() ?? "";
  if (!url.startsWith("/uploads/")) {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  const row = await getMediaAssetByUrl(url);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: row.id,
    url: row.url,
    alt: row.alt ?? "",
    title: row.title ?? "",
  });
}
