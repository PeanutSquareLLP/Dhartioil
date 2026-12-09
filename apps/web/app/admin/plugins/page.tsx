import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readPluginList } from "@/lib/plugins/catalog";
import { getUserPermissionContext } from "@/lib/rbac";
import { PluginsList } from "./plugins-list";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminPluginsPage() {
  const ctx = await getUserPermissionContext();
  const canExport = Boolean(ctx?.isSuperAdmin);
  const plugins = readPluginList();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div className="max-w-xl">
          <h1 className="text-2xl font-semibold tracking-tight">Plugins</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {canExport
              ? "Configure a plugin in this site, or download the package for another React project."
              : "Configure the plugins built into this site."}
          </p>
        </div>
        {canExport ? (
          <Button asChild variant="outline" className="gap-2">
            <a href="/api/admin/plugins/all/export" download>
              <Upload className="size-4" />
              Export all
            </a>
          </Button>
        ) : null}
      </div>

      <PluginsList plugins={plugins} canExport={canExport} />
    </div>
  );
}
