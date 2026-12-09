import Link from "next/link";
import {
  AppWindow,
  Bot,
  Briefcase,
  ChartColumn,
  Cookie,
  MessageCircle,
  Upload,
  Send,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PluginIconName, PluginListItem } from "@/lib/plugins/catalog";

const ICONS: Record<PluginIconName, typeof ShieldCheck> = {
  ShieldCheck,
  Cookie,
  Send,
  ChartColumn,
  AppWindow,
  Briefcase,
  MessageCircle,
  Bot,
};

export function PluginsList({
  plugins,
  canExport,
}: {
  plugins: PluginListItem[];
  canExport: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {plugins.map((plugin) => {
        const Icon = ICONS[plugin.iconName];
        return (
          <article
            key={plugin.id}
            className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-colors hover:border-primary/35"
          >
            <div className="flex gap-4 p-5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold tracking-tight text-foreground">{plugin.name}</h2>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {plugin.version}
                  </span>
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{plugin.packageName}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{plugin.description}</p>
                <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
                  {plugin.category}
                </p>
              </div>
            </div>
            <div className="mt-auto flex items-center justify-end gap-2 border-t bg-muted/40 px-5 py-3">
              {canExport ? (
                <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <a href={`/api/admin/plugins/${plugin.id}/export`} download>
                    <Upload className="size-3.5" />
                    Export ZIP
                  </a>
                </Button>
              ) : null}
              <Button asChild size="sm" className="h-8 gap-1.5 text-xs">
                <Link href={plugin.settingsHref}>
                  <Settings className="size-3.5" />
                  Configure
                </Link>
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
