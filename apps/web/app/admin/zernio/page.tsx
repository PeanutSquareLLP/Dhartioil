import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ZERNIO_PLATFORMS } from "@peanutsquare/plugin-zernio/platforms";
import { getZernioApiKeySource, loadZernioSettings, zernioCallbackUrl } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { saveZernioSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function ZernioPluginPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "view")) redirect("/admin");
  const canEdit = contextHasPermission(ctx, "plugins", "update");
  const sp = (await props.searchParams) ?? {};
  const [s, keySource] = await Promise.all([loadZernioSettings(), getZernioApiKeySource()]);
  const encrypted = !!process.env.SMM_ENCRYPTION_KEY?.trim();

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/plugins" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Zernio social publishing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect social channels through Zernio and schedule posts from the{" "}
          <Link href="/admin/social-calendar" className="underline">social calendar</Link>. Google Business Profile posts help local search.
        </p>
      </div>

      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved.</p> : null}
      {sp.error === "forbidden" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}
      {sp.error === "key" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">That doesn&apos;t look like a Zernio API key. Nothing was saved for the key.</p> : null}

      <form action={saveZernioSettingsAction} className="space-y-6">
        <fieldset disabled={!canEdit} className="space-y-6">
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">General</h2>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="mt-1" />
              <span>
                <span className="font-medium">Enable Zernio plugin</span>
                <span className="block text-xs text-muted-foreground">Off by default. While off, connecting channels and scheduling are blocked.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="requireApproval" defaultChecked={s.requireApproval} className="mt-1" />
              <span>
                <span className="font-medium">Posts need approval before they are scheduled</span>
                <span className="block text-xs text-muted-foreground">Approvers need the &quot;Social post approval → update&quot; permission (Super Admin has it).</span>
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="z-tz">Timezone for scheduled posts</Label>
                <Input id="z-tz" name="timezone" defaultValue={s.timezone} placeholder="Asia/Kolkata" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="z-prof">Zernio profile name</Label>
                <Input id="z-prof" name="profileName" defaultValue={s.profileName} />
                <p className="text-xs text-muted-foreground">Used once, when the first channel is connected.</p>
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">API key</h2>
            <p className="text-sm text-muted-foreground">
              Status:{" "}
              {keySource === "settings" ? "saved in plugin settings" : keySource === "env" ? "using ZERNIO_API_KEY from the server environment" : "not set"}
              {keySource === "settings" && !encrypted ? " (stored unencrypted: set SMM_ENCRYPTION_KEY on the server to encrypt it)" : ""}.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="z-key">New API key</Label>
              <Input id="z-key" name="apiKey" type="password" autoComplete="off" placeholder="Leave blank to keep the current key" />
              <p className="text-xs text-muted-foreground">Create one in the Zernio dashboard under API keys. The key is never shown again here.</p>
            </div>
            {keySource === "settings" ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="clearApiKey" /> Remove the saved key
              </label>
            ) : null}
          </section>

          {canEdit ? <Button type="submit">Save settings</Button> : null}
        </fieldset>
      </form>

      <section className="space-y-2 rounded-lg border bg-card p-4 text-sm">
        <h2 className="font-semibold">Setup</h2>
        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Add the API key and tick &quot;Enable&quot;, then save.</li>
          <li>
            Open <Link href="/admin/accounts" className="underline">Social channels</Link> and press Connect on Google Business Profile first. Zernio returns you to{" "}
            <code className="rounded bg-muted px-1 text-xs">{zernioCallbackUrl()}</code>.
          </li>
          <li>
            Draft posts in the <Link href="/admin/social-calendar" className="underline">social calendar</Link>, get them approved, and they are scheduled in Zernio.
          </li>
        </ol>
        <p className="pt-2 text-xs text-muted-foreground">Supported channels: {ZERNIO_PLATFORMS.map((p) => p.label).join(", ")}.</p>
      </section>
    </div>
  );
}
