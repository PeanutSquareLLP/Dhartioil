import { countMediaAssets, insertMediaAsset, listMediaAssets } from "@repo/db";
import { NextResponse } from "next/server";
import { requireMediaAccess } from "@/lib/rbac";
import {
  assertSafeRasterImage,
  clientUploadError,
  IMAGE_UPLOAD_ERROR,
  saveUploadBuffer,
  uniqueUploadPath,
  validateMime,
} from "@/lib/media-upload-path";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;

export async function GET(req: Request) {
  try {
    await requireMediaAccess("view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(60, Math.max(1, Number(searchParams.get("limit") ?? "24") || 24));
    const skip = (page - 1) * limit;
    const search = searchParams.get("q") ?? undefined;
    const year = searchParams.get("year") ?? undefined;
    const month = searchParams.get("month") ?? undefined;
    const day = searchParams.get("day") ?? undefined;

    const [items, total] = await Promise.all([
      listMediaAssets({ skip, take: limit, search, year, month, day }),
      countMediaAssets({ search, year, month, day }),
    ]);

    return NextResponse.json({ items, total, page, limit });
  } catch (e) {
    console.error("[GET /api/admin/media]", e);
    return NextResponse.json({ error: "Failed to load media" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let session: Awaited<ReturnType<typeof requireMediaAccess>>;
  try {
    session = await requireMediaAccess("create");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File too large" }, { status: 400 });
    }

    const mime = file.type || "application/octet-stream";
    if (mime !== "application/octet-stream" && !validateMime(mime)) {
      return NextResponse.json({ error: IMAGE_UPLOAD_ERROR }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    let stored: Buffer;
    try {
      stored = assertSafeRasterImage(buf, file.name);
    } catch (e) {
      const message = clientUploadError(e);
      if (message) return NextResponse.json({ error: message }, { status: 400 });
      throw e;
    }

    const { diskPath, publicUrl } = await uniqueUploadPath(file.name);

    await saveUploadBuffer(diskPath, stored);
    const storedMime = publicUrl.endsWith(".svg") ? "image/svg+xml" : mime;

    const id = crypto.randomUUID();
    const row = await insertMediaAsset({
      id,
      url: publicUrl,
      mime: storedMime,
      sizeBytes: stored.length,
      width: null,
      height: null,
      originalName: file.name,
      alt: "",
      title: "",
      uploadedById: session.user.id ?? null,
    });

    return NextResponse.json(row);
  } catch (e) {
    console.error("[POST /api/admin/media]", e);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
