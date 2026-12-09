import { z } from "zod";
import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";
import { createTag, getTagById, listTagsWithMeta } from "@/modules/taxonomy/taxonomy.service";

export const runtime = "nodejs";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().max(200).optional(),
});

export const GET = withApiLogging(async () => {
  try {
    const items = await listTagsWithMeta();
    return jsonOk({ items });
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const POST = withApiLogging(async (req) => {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return toErrorResponse(new Error("Invalid JSON"));
    }
    const parsed = createSchema.parse(body);
    const { id } = await createTag({ name: parsed.name, slug: parsed.slug });
    const row = await getTagById(id);
    return jsonOk(row, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
});
