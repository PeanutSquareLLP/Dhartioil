import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_PROMPTS, ENGINE_DEFS, ENGINE_IDS, engineModel, missingEngineEnv } from "@peanutsquare/plugin-ai-visibility/server";
import { listPrompts, loadVisibilitySettings } from "@/lib/plugins/ai-visibility-host";
import { saveVisibilitySettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "AI visibility settings | Admin",
  robots: { index: false, follow: false, nocache: true },
};

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

const textareaCls =
  "min-h-32 w-full rounded-md border bg-background px-3 py-2 font-mono text-[13px] leading-relaxed shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function AiVisibilitySettingsPage(props: PageProps) {
  const sp = (await props.searchParams) ?? {};
  const [settings, prompts] = await Promise.all([loadVisibilitySettings(), listPrompts().catch(() => null)]);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://your-site.example").replace(/\/$/, "");
  const promptText =prompts?.length ? prompts.map((p) => `${p.topic}: ${p.text}`).join("\n") : DEFAULT_PROMPTS.join("\n");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/insights?tab=ai" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to AI visibility
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">AI visibility settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Which buyer questions to check every morning, on which AI assistants, and which brands count as us and as competitors.
        </p>
      </div>

      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved.</p> : null}
      {sp.error ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}
      {prompts === null ? (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          The AI visibility tables are missing. Run <code>bun run db:deploy</code> on the server, then reload.
        </p>
      ) : null}

      <form action={saveVisibilitySettingsAction} className="space-y-6">
        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">AI engines</h2>
          <p className="text-xs text-muted-foreground">API keys are read from the server environment only. Engines without a key are skipped.</p>
          <div className="space-y-2">
            {ENGINE_IDS.map((id) => {
              const missing = missingEngineEnv(id);
              const model = engineModel(id);
              return (
                <label key={id} className="flex items-start gap-3 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="engines" value={id} defaultChecked={settings.engines.includes(id)} className="mt-1" />
                  <span className="flex-1">
                    <span className="font-medium">{ENGINE_DEFS[id].label}</span>
                    {model ? <span className="ml-2 text-xs text-muted-foreground">model {model}</span> : null}
                    <span className="block text-xs">
                      {missing.length ? (
                        <span className="text-red-700">Missing {missing.join(", ")}</span>
                      ) : (
                        <span className="text-emerald-700">Key set ({ENGINE_DEFS[id].keyEnv.join(", ")})</span>
                      )}
                      {ENGINE_DEFS[id].modelEnv ? <span className="text-muted-foreground"> · model override: {ENGINE_DEFS[id].modelEnv}</span> : null}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="maxPromptsPerRun">Max prompts per run</Label>
              <Input id="maxPromptsPerRun" name="maxPromptsPerRun" type="number" min={1} max={200} defaultValue={settings.maxPromptsPerRun} />
              <p className="text-xs text-muted-foreground">Budget cap. Calls per day = prompts × engines.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="country">Country</Label>
              <Input id="country" name="country" maxLength={2} defaultValue={settings.country} />
              <p className="text-xs text-muted-foreground">Two-letter code passed to engines as the user&apos;s location.</p>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Our brand</h2>
          <div className="space-y-1.5">
            <Label htmlFor="brandName">Brand name</Label>
            <Input id="brandName" name="brandName" defaultValue={settings.brandName} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="brandAliases">Other spellings</Label>
            <Input id="brandAliases" name="brandAliases" defaultValue={settings.brandAliases} />
            <p className="text-xs text-muted-foreground">Comma-separated. Avoid short words like &quot;SAS&quot; that match other companies.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="brandDomain">Domain</Label>
            <Input id="brandDomain" name="brandDomain" defaultValue={settings.brandDomain} />
            <p className="text-xs text-muted-foreground">Citations to this domain or any subdomain count as ours.</p>
          </div>
        </section>

        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Competitors</h2>
          <textarea name="competitors" defaultValue={settings.competitors} className={textareaCls} rows={10} />
          <p className="text-xs text-muted-foreground">
            One per line. Add spellings after a bar: <code>Zoho CRM | Zoho</code>. Brands not listed are still picked up from answer lists.
          </p>
        </section>

        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Buyer prompts</h2>
          <textarea name="prompts" defaultValue={promptText} className={textareaCls} rows={18} />
          <p className="text-xs text-muted-foreground">
            One question per line, written the way a dealer or manufacturer would ask it. Start with a topic to group them: <code>Morbi: ERP for ceramic factory in Morbi</code>.
            Removing a line stops checking it but keeps its history.
            {prompts && !prompts.length ? " These are the starter prompts; save to use them." : ""}
          </p>
        </section>

        <Button type="submit">Save settings</Button>
      </form>

      <section className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
        <h2 className="font-semibold">Daily schedule</h2>
        <p className="text-muted-foreground">
          Add this line to the server crontab (<code>crontab -e</code>) to run at 6:00 IST. CRON_SECRET must be set in the app&apos;s .env.
        </p>
        <pre className="overflow-x-auto rounded bg-background p-2 text-xs">
          30 0 * * * curl -fsS -X POST -H &quot;x-cron-secret: $CRON_SECRET&quot; {siteUrl}/api/cron/ai-visibility
        </pre>
      </section>
    </div>
  );
}
