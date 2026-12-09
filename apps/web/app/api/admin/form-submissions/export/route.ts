import { NextResponse } from "next/server";

import { buildFormSubmissionsCsv } from "@/lib/forms/export-form-submissions-csv";
import { requirePermission } from "@/lib/rbac";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** @deprecated Use /api/admin/form-submissions-export */
export async function GET(req: Request) {
  try {
    await requirePermission("form_submissions", "view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const raw: Record<string, string> = {};
    searchParams.forEach((v, k) => {
      raw[k] = v;
    });

    const csv = await buildFormSubmissionsCsv(raw);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="form-submissions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("[api/admin/form-submissions/export]", err);
    return NextResponse.json({ error: "Failed to export submissions" }, { status: 500 });
  }
}
