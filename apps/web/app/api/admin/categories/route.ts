import { NextResponse } from "next/server";
import { ForbiddenError, requireAnyPermission } from "@/lib/rbac";
import { listCategoriesWithMeta } from "@/modules/taxonomy/taxonomy.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAnyPermission([
      { module: "categories", action: "view" },
      { module: "posts", action: "view" },
      { module: "posts", action: "create" },
      { module: "posts", action: "update" },
    ]);
  } catch (error) {
    const status = error instanceof ForbiddenError ? 403 : 401;
    return NextResponse.json({ error: "Unauthorized" }, { status });
  }

  const categories = await listCategoriesWithMeta();
  return NextResponse.json(
    { categories },
    { headers: { "Cache-Control": "no-store" } },
  );
}
