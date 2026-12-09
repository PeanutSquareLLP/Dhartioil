import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INSIGHTS_SETTING_FIELDS, readServiceAccount } from "@peanutsquare/plugin-insights/server";
import { getInsightsConfig, loadInsightsSettings } from "@/lib/plugins/insights-host";
import { saveInsightsSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function InsightsSettingsPage(props: PageProps) {
  const sp = (await props.searchParams) ?? {};
  const [saved, cfg] = await Promise.all([loadInsightsSettings(), getInsightsConfig()]);
  const sa = readServiceAccount();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/plugins" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Site insights settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Leave a field empty to use its environment variable. <Link href="/admin/insights" className="underline">Open the dashboard</Link>.
        </p>
      </div>

      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved.</p> : null}
      {sp.error ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}

      <div className="rounded-lg border bg-card p-4 text-sm">
        <p className="font-medium">Google service account (environment only)</p>
        {sa ? (
          <p className="mt-1 text-muted-foreground">
            GOOGLE_SERVICE_ACCOUNT_JSON is set. Share GA4, Search Console and the dashboard sheet with{" "}
            <code className="rounded bg-muted px-1">{sa.client_email}</code>.
          </p>
        ) : (
          <p className="mt-1 text-red-700">GOOGLE_SERVICE_ACCOUNT_JSON is not set or not valid JSON. Add it to this server&apos;s .env and restart.</p>
        )}
      </div>

      <form action={saveInsightsSettingsAction} className="space-y-4">
        {INSIGHTS_SETTING_FIELDS.map((f) => {
          const savedVal = saved?.[f.key];
          const origin = cfg.origin[f.key];
          return (
            <div key={f.key} className="space-y-1.5">
              <Label htmlFor={`ins-${f.key}`}>{f.label}</Label>
              <Input
                id={`ins-${f.key}`}
                name={f.key}
                type={f.kind === "number" ? "number" : "text"}
                step={f.kind === "number" ? "0.01" : undefined}
                defaultValue={savedVal === undefined || savedVal === 0 ? "" : String(savedVal)}
                placeholder={f.placeholder}
              />
              <p className="text-xs text-muted-foreground">
                {f.help} Env: <code>{f.env}</code>. In use:{" "}
                <span className="font-medium">{String(cfg[f.key]) || "—"}</span> ({origin})
              </p>
            </div>
          );
        })}
        <Button type="submit">Save settings</Button>
      </form>
    </div>
  );
}
