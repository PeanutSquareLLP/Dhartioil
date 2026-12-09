import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { insertMediaAsset } from "@repo/db";
import { getAppOrigin } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { checkSocialMedia, saveSocialUpload, SOCIAL_MAX_FILES, SOCIAL_VIDEO_MAX_BYTES } from "@/modules/social-calendar/media";

export const runtime = "nodejs";

/**
 * Upload images/videos for social calendar posts. Files land in public/uploads/YYYY/MM/DD
 * (same storage as the media library) under random names, and are also listed in the media library.
 */
export async function POST(req: Request) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !(contextHasPermission(ctx, "social_calendar", "create") || contextHasPermission(ctx, "social_calendar", "update"))) {
    return NextResponse.json({ error: "You don't have permission to upload post media." }, { status: 403 });
  }
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > SOCIAL_VIDEO_MAX_BYTES + 1024 * 1024) {
    return NextResponse.json({ error: "Upload too large. Videos must be 100 MB or smaller." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the upload." }, { status: 400 });
  }
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (files.length > SOCIAL_MAX_FILES) return NextResponse.json({ error: `Up to ${SOCIAL_MAX_FILES} files at a time.` }, { status: 400 });

  const origin = getAppOrigin();
  const out: { url: string; kind: "image" | "video"; width: number | null; height: number | null; name: string }[] = [];
  for (const file of files) {
    let checked;
    try {
      checked = checkSocialMedia(Buffer.from(await file.arrayBuffer()), file.type || "");
    } catch (e) {
      return NextResponse.json({ error: `${file.name.slice(0, 80)}: ${e instanceof Error ? e.message : "Not allowed."}`, uploaded: out }, { status: 400 });
    }
    try {
      const publicUrl = await saveSocialUpload(checked.bytes, checked.ext);
      await insertMediaAsset({
        id: randomUUID(),
        url: publicUrl,
        mime: checked.mime,
        sizeBytes: checked.bytes.length,
        width: checked.width,
        height: checked.height,
        originalName: file.name.slice(0, 180),
        alt: "",
        title: "",
        uploadedById: ctx.session.user.id ?? null,
      });
      out.push({ url: `${origin}${publicUrl}`, kind: checked.kind, width: checked.width, height: checked.height, name: file.name.slice(0, 80) });
    } catch (e) {
      console.error("[POST /api/admin/social-calendar/media]", e);
      return NextResponse.json({ error: "Saving the file failed. Check that the uploads folder is writable.", uploaded: out }, { status: 500 });
    }
  }
  return NextResponse.json({ files: out });
}
