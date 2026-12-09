import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isTawkActive } from "@peanutsquare/plugin-tawk";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loadTawkSettings } from "@/lib/plugins/tawk-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { saveTawkSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function TawkPluginPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "view")) redirect("/admin");
  const canEdit = contextHasPermission(ctx, "plugins", "update");
  const sp = (await props.searchParams) ?? {};
  const s = await loadTawkSettings();
  const active = isTawkActive(s);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/plugins" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Tawk.to live chat</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Shows the Tawk.to chat bubble on every public page, so visitors can message your team. Staff pages and the login page never show it.
        </p>
      </div>

      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved. Public pages pick up the change straight away.</p> : null}
      {sp.error === "forbidden" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}
      {sp.error === "ids" ? (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          Nothing was saved. The property ID must be 24 letters and digits (0–9, a–f) and the widget ID only letters and digits. Easiest fix: paste the full Direct Chat Link into the Property ID field.
        </p>
      ) : null}

      <p className={`rounded-md border px-3 py-2 text-sm ${active ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
        {active ? "Chat is live on the public site." : s.enabled ? "Chat is switched on but the IDs are missing, so it is not shown." : "Chat is off."}
      </p>

      <form action={saveTawkSettingsAction} className="space-y-6">
        <fieldset disabled={!canEdit} className="space-y-6">
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="mt-1" />
              <span>
                <span className="font-medium">Show the chat widget on the public site</span>
                <span className="block text-xs text-muted-foreground">Off by default. Needs both IDs below.</span>
              </span>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tawk-property">Property ID</Label>
                <Input id="tawk-property" name="propertyId" defaultValue={s.propertyId} placeholder="5f1a2b3c4d5e6f7a8b9c0d1e" autoComplete="off" spellCheck={false} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tawk-widget">Widget ID</Label>
                <Input id="tawk-widget" name="widgetId" defaultValue={s.widgetId} placeholder="1abc2def3 or default" autoComplete="off" spellCheck={false} />
              </div>
            </div>
            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Where to find them</p>
              <p className="mt-1">
                Tawk.to dashboard → Administration → Channels → Chat Widget. The Direct Chat Link looks like{" "}
                <code className="rounded bg-background px-1">https://tawk.to/chat/&lt;property ID&gt;/&lt;widget ID&gt;</code>. You can paste that whole link
                into the Property ID field and both IDs are filled in when you save.
              </p>
            </div>
          </section>

          {canEdit ? <Button type="submit">Save settings</Button> : null}
        </fieldset>
      </form>
    </div>
  );
}
