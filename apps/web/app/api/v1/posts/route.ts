import { PublishStatus } from "@repo/db";
import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";
import {
  createPostFromApi,
  listPostsForApi,
  parseApiPostCreate,
  serializePost,
} from "@/modules/content-api/posts";

export const runtime = "nodejs";

export const GET = withApiLogging(async (req) => {
  try {
    const { searchParams } = new URL(req.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const limit = Number(searchParams.get("limit") ?? "20") || 20;
    const q = searchParams.get("q") ?? undefined;
    const statusRaw = searchParams.get("status");
    let status: PublishStatus | undefined;
    if (statusRaw) {
      if (!Object.values(PublishStatus).includes(statusRaw as PublishStatus)) {
        return toErrorResponse(new Error(`Invalid status. Use one of: ${Object.values(PublishStatus).join(", ")}`));
      }
      status = statusRaw as PublishStatus;
    }
    const result = await listPostsForApi({ page, limit, q, status });
    return jsonOk(result);
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const POST = withApiLogging(async (req, { apiKey }) => {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return toErrorResponse(new Error("Invalid JSON"));
    }
    const parsed = parseApiPostCreate(body);
    const post = await createPostFromApi(parsed, apiKey.createdById);
    return jsonOk(serializePost(post), 201);
  } catch (err) {
    return toErrorResponse(err);
  }
});
