import { ENGINE_IDS } from "@peanutsquare/plugin-ai-visibility/server";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

import { importBrowserAnswers } from "@/lib/plugins/ai-visibility-host";
import { requirePermission } from "@/lib/rbac";

export const runtime = "nodejs";

/**
 * POST answers collected by asking ChatGPT / Gemini / Claude in a browser
 * (free web apps instead of paid API calls). Stored as one run, same as the daily runner.
 */
const rowSchema = z.object({
  prompt: z.string().min(2).max(500),
  engine: z.enum(ENGINE_IDS),
  runDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  text: z.string().max(60_000).optional(),
  excerpt: z.string().max(2_000).optional(),
  brands: z.array(z.object({ name: z.string().min(1).max(120), rank: z.number().int().min(1).max(200), known: z.boolean().optional() })).max(60).optional(),
  citations: z.array(z.union([z.string().max(2_000), z.object({ url: z.string().max(2_000) }).passthrough()])).max(80).optional(),
});

const bodySchema = z.object({ answers: z.array(rowSchema).min(1).max(600) });

export async function POST(req: Request) {
  try {
    await requirePermission("plugins", "update");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const result = await importBrowserAnswers(parsed.data.answers);
    if (result.started) revalidatePath("/admin/insights");
    return NextResponse.json(result, { status: result.started ? 200 : 409 });
  } catch (e) {
    console.error("[ai-visibility] import failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Import failed. Check the server log." }, { status: 500 });
  }
}
