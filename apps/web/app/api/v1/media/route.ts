import { countMediaAssets, insertMediaAsset, listMediaAssets } from "@repo/db";
import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonError, jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";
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

export const GET = withApiLogging(async (req) => {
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

    return jsonOk({ items, total, page, limit });
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const POST = withApiLogging(async (req, { apiKey }) => {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonError("Missing file", 400);
    }

    if (file.size > MAX_BYTES) {
      return jsonError("File too large (max 15MB)", 400);
    }

    const mime = file.type || "application/octet-stream";
    if (mime !== "application/octet-stream" && !validateMime(mime)) {
      return jsonError(IMAGE_UPLOAD_ERROR, 400);
    }

    const buf = Buffer.from(await file.arrayBuffer());
    let stored: Buffer;
    try {
      stored = assertSafeRasterImage(buf, file.name);
    } catch (e) {
      const message = clientUploadError(e);
      if (message) return jsonError(message, 400);
      throw e;
    }

    const { diskPath, publicUrl } = await uniqueUploadPath(file.name);

    await saveUploadBuffer(diskPath, stored);
    const storedMime = publicUrl.endsWith(".svg") ? "image/svg+xml" : mime;

    const alt = typeof form.get("alt") === "string" ? String(form.get("alt")) : "";
    const title = typeof form.get("title") === "string" ? String(form.get("title")) : "";

    const id = crypto.randomUUID();
    const row = await insertMediaAsset({
      id,
      url: publicUrl,
      mime: storedMime,
      sizeBytes: stored.length,
      width: null,
      height: null,
      originalName: file.name,
      alt,
      title,
      uploadedById: apiKey.createdById,
    });

    return jsonOk(row, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
});
