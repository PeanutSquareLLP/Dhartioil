import { getMediaAssetById, updateMediaAssetMeta } from "@repo/db";
import { NextResponse } from "next/server";
import { requireMediaAccess } from "@/lib/rbac";

export const runtime = "nodejs";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireMediaAccess("update");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const existing = await getMediaAssetById(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const o = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const patch: { alt?: string; title?: string } = {};
  if (typeof o.alt === "string") patch.alt = o.alt;
  if (typeof o.title === "string") patch.title = o.title;

  if (patch.alt === undefined && patch.title === undefined) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const row = await updateMediaAssetMeta(id, patch);
  return NextResponse.json(row);
}
