import { z } from "zod";
import { withApiLogging } from "@/modules/api-keys/with-api-logging";
import { jsonOk, toErrorResponse } from "@/modules/api-keys/api-response";
import { getCategoryById, updateCategory } from "@/modules/taxonomy/taxonomy.service";

export const runtime = "nodejs";

const updateSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().max(200).optional(),
  parentId: z.string().nullable().optional(),
});

export const GET = withApiLogging(async (_req, { params }) => {
  try {
    const id = params.id;
    if (!id) return toErrorResponse(new Error("Category not found"));
    const row = await getCategoryById(id);
    if (!row) return toErrorResponse(new Error("Category not found"));
    return jsonOk(row);
  } catch (err) {
    return toErrorResponse(err);
  }
});

export const PATCH = withApiLogging(async (req, { params }) => {
  try {
    const id = params.id;
    if (!id) return toErrorResponse(new Error("Category not found"));
    const existing = await getCategoryById(id);
    if (!existing) return toErrorResponse(new Error("Category not found"));

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return toErrorResponse(new Error("Invalid JSON"));
    }
    const parsed = updateSchema.parse(body);
    await updateCategory(id, {
      name: parsed.name,
      slug: parsed.slug,
      parentId: parsed.parentId === undefined ? existing.parentId : parsed.parentId,
    });
    const row = await getCategoryById(id);
    return jsonOk(row);
  } catch (err) {
    return toErrorResponse(err);
  }
});
