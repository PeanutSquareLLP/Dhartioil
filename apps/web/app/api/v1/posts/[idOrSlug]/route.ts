import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";
import {
  deletePostFromApi,
  getPostByIdOrSlug,
  parseApiPostUpdate,
  serializePost,
  updatePostFromApi,
} from "@/modules/content-api/posts";

export const runtime = "nodejs";

export const GET = withApiLogging(async (_req, { params }) => {
  try {
    const idOrSlug = params.idOrSlug;
    if (!idOrSlug) return toErrorResponse(new Error("Post not found"));
    const post = await getPostByIdOrSlug(idOrSlug);
    if (!post) return toErrorResponse(new Error("Post not found"));
    return jsonOk(serializePost(post));
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const PATCH = withApiLogging(async (req, { apiKey, params }) => {
  try {
    const idOrSlug = params.idOrSlug;
    if (!idOrSlug) return toErrorResponse(new Error("Post not found"));
    const existing = await getPostByIdOrSlug(idOrSlug);
    if (!existing) return toErrorResponse(new Error("Post not found"));

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return toErrorResponse(new Error("Invalid JSON"));
    }
    const parsed = parseApiPostUpdate(body);
    const post = await updatePostFromApi(existing.id, parsed, apiKey.createdById);
    return jsonOk(serializePost(post));
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const DELETE = withApiLogging(async (_req, { params }) => {
  try {
    const idOrSlug = params.idOrSlug;
    if (!idOrSlug) return toErrorResponse(new Error("Post not found"));
    const existing = await getPostByIdOrSlug(idOrSlug);
    if (!existing) return toErrorResponse(new Error("Post not found"));
    await deletePostFromApi(existing.id);
    return jsonOk({ ok: true, id: existing.id });
  } catch (err) {
    return toErrorResponse(err);
  }
});
