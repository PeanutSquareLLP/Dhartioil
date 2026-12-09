import { RecaptchaVersion } from "@repo/db";

import { AdminServerForm } from "@/components/admin-server-form";
import { AdminPageError } from "@/components/admin-page-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getFormFeatureErrorMessage, isRecaptchaPrismaReady } from "@/lib/forms/prisma-forms";
import { deriveRecaptchaStatus } from "@/lib/recaptcha/status";
import { statusLabel } from "@/lib/recaptcha/status";
import { getRecaptchaSettings } from "@/lib/recaptcha/settings";
import { hasEncryptionKey, isUsingDevEncryptionFallback } from "@/lib/smtp/crypto";
import { saveRecaptchaSettingsAction } from "@/modules/forms/recaptcha-admin-actions";
import { RecaptchaTestPanel } from "@/modules/forms/recaptcha-test-panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminRecaptchaSettingsPage() {
  if (!isRecaptchaPrismaReady()) {
    return (
      <AdminPageError
        title="reCAPTCHA Settings unavailable"
        message="Prisma client is out of date. Run npm run db:generate from the repo root, then restart the dev server."
      />
    );
  }

  let settings: Awaited<ReturnType<typeof getRecaptchaSettings>> = null;
  try {
    settings = await getRecaptchaSettings();
  } catch (err) {
    console.error("[admin/recaptcha-settings] load failed", err);
    return (
      <AdminPageError title="reCAPTCHA Settings could not load" message={getFormFeatureErrorMessage(err)} />
    );
  }

  const keyConfigured = hasEncryptionKey();
  const devFallback = isUsingDevEncryptionFallback();
  const initialStatus = deriveRecaptchaStatus(settings);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">reCAPTCHA Settings</h1>
          <p className="text-sm text-muted-foreground">
            Protect contact forms on the marketing site. Hero consultation form is not affected.
          </p>
        </div>
        <Badge variant="outline">{statusLabel(initialStatus)}</Badge>
      </div>

      {!keyConfigured ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          Set <code className="text-xs">SETTINGS_ENCRYPTION_KEY</code> in repo root <code className="text-xs">.env</code>{" "}
          (or use <code className="text-xs">AUTH_SECRET</code> in development), then restart dev.
        </div>
      ) : devFallback ? (
        <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-950 dark:text-blue-100">
          Development: secret key encrypted with <code className="text-xs">AUTH_SECRET</code>. Set{" "}
          <code className="text-xs">SETTINGS_ENCRYPTION_KEY</code> for production.
        </div>
      ) : null}

      <div className="rounded-xl border bg-card p-6">
        <AdminServerForm action={saveRecaptchaSettingsAction} successToast="reCAPTCHA settings saved" className="space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="enabled"
              name="enabled"
              value="true"
              defaultChecked={settings?.enabled ?? false}
              className="size-4 rounded border-input"
            />
            <Label htmlFor="enabled" className="font-normal cursor-pointer">
              Enable reCAPTCHA on contact forms
            </Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="version">Version</Label>
            <select
              id="version"
              name="version"
              defaultValue={settings?.version ?? RecaptchaVersion.V3}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value={RecaptchaVersion.V3}>v3 (recommended)</option>
              <option value={RecaptchaVersion.V2}>v2 (checkbox)</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="siteKey">Site Key</Label>
            <Input id="siteKey" name="siteKey" defaultValue={settings?.siteKey ?? ""} placeholder="Public site key" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="secretKey">Secret Key</Label>
            <Input
              id="secretKey"
              name="secretKey"
              type="password"
              autoComplete="new-password"
              placeholder={settings?.hasSecretKey ? "Leave blank to keep current secret" : "Required when enabled"}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v3MinScore">v3 minimum score (0–1)</Label>
            <Input
              id="v3MinScore"
              name="v3MinScore"
              type="number"
              step="0.1"
              min={0}
              max={1}
              defaultValue={settings?.v3MinScore ?? 0.5}
            />
            <p className="text-xs text-muted-foreground">Only applied when version is v3.</p>
          </div>

          <Button type="submit" variant="secondary" disabled={!keyConfigured}>
            Save settings
          </Button>
        </AdminServerForm>
      </div>

      <RecaptchaTestPanel
        enabled={settings?.enabled ?? false}
        version={settings?.version ?? RecaptchaVersion.V3}
        siteKey={settings?.siteKey ?? null}
        initialStatus={initialStatus}
      />
    </div>
  );
}
