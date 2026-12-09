import { NextResponse } from "next/server";
import { getUserPermissionContext } from "@/lib/rbac";
import { isPluginId } from "@/lib/plugins/catalog";
import { exportAllPluginsZip, exportPluginZip } from "@/lib/plugins/plugin-exporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await getUserPermissionContext();
  if (!ctx?.session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  if (id !== "all" && !isPluginId(id)) {
    return NextResponse.json({ error: "Unknown plugin" }, { status: 404 });
  }

  try {
    const { buffer, filename } =
      id === "all" ? await exportAllPluginsZip() : await exportPluginZip(id);

    return new Response(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": buffer.length.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Failed to export plugin zip", error);
    return NextResponse.json({ error: "Could not export this plugin" }, { status: 500 });
  }
}
