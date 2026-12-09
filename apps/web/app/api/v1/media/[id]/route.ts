import { getMediaAssetById, updateMediaAssetMeta } from "@repo/db";
import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonError, jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";

export const runtime = "nodejs";

export const PATCH = withApiLogging(async (req, { params }) => {
  try {
    const id = params.id;
    if (!id) return jsonError("Not found", 404);

    const existing = await getMediaAssetById(id);
    if (!existing) return jsonError("Not found", 404);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonError("Invalid JSON", 400);
    }

    const o = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const patch: { alt?: string; title?: string } = {};
    if (typeof o.alt === "string") patch.alt = o.alt;
    if (typeof o.title === "string") patch.title = o.title;

    if (patch.alt === undefined && patch.title === undefined) {
      return jsonError("Nothing to update", 400);
    }

    const row = await updateMediaAssetMeta(id, patch);
    return jsonOk(row);
  } catch (err) {
    return toErrorResponse(err);
  }
});
