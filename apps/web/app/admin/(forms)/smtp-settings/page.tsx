import { SmtpEncryption } from "@repo/db";

import { AdminServerForm } from "@/components/admin-server-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminPageError } from "@/components/admin-page-error";
import { getFormFeatureErrorMessage, isSmtpPrismaReady } from "@/lib/forms/prisma-forms";
import { hasEncryptionKey, isUsingDevEncryptionFallback } from "@/lib/smtp/crypto";
import { resolveMailFrom } from "@/lib/smtp/mail-from";
import { getSmtpSettings, getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { saveSmtpSettingsAction } from "@/modules/forms/smtp-admin-actions";
import { SmtpTestEmailForm } from "@/modules/forms/smtp-test-email-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminSmtpSettingsPage() {
  if (!isSmtpPrismaReady()) {
    return (
      <AdminPageError
        title="SMTP Settings unavailable"
        message="Prisma client is out of date. Run npm run db:generate from the repo root, then restart the dev server."
      />
    );
  }

  let settings: Awaited<ReturnType<typeof getSmtpSettings>> = null;
  try {
    settings = await getSmtpSettings();
  } catch (err) {
    console.error("[admin/smtp-settings] load failed", err);
    return (
      <AdminPageError title="SMTP Settings could not load" message={getFormFeatureErrorMessage(err)} />
    );
  }

  const keyConfigured = hasEncryptionKey();
  const devFallback = isUsingDevEncryptionFallback();

  const smtpWithPassword = await getSmtpSettingsWithPassword();
  const fromDomainMismatch =
    smtpWithPassword &&
    isSmtpConfigured(smtpWithPassword) &&
    resolveMailFrom(smtpWithPassword).envelopeFrom !== smtpWithPassword.fromEmail.trim();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">SMTP Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure outbound email for consultation form notifications and auto-replies.
        </p>
      </div>

      {!keyConfigured ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          <p>
            Add <code className="text-xs">SETTINGS_ENCRYPTION_KEY</code> to your repo root{" "}
            <code className="text-xs">.env</code> or <code className="text-xs">.env.local</code> (32-byte base64),
            then restart the dev server.
          </p>
          <p className="mt-2 font-mono text-xs opacity-90">
            Generate: node -e &quot;console.log(require(&apos;crypto&apos;).randomBytes(32).toString(&apos;base64&apos;))&quot;
          </p>
          <p className="mt-2 text-xs opacity-90">
            In development, save also works if <code className="text-xs">AUTH_SECRET</code> is set (temporary fallback).
          </p>
        </div>
      ) : devFallback ? (
        <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-950 dark:text-blue-100">
          Development mode: encrypting credentials with <code className="text-xs">AUTH_SECRET</code>. Set{" "}
          <code className="text-xs">SETTINGS_ENCRYPTION_KEY</code> before production deploy.
        </div>
      ) : null}

      {fromDomainMismatch ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          <p className="font-medium">External email deliverability (Gmail, Outlook, Hotmail)</p>
          <p className="mt-1">
            Your <strong>From Email</strong> ({smtpWithPassword?.fromEmail}) is on a different domain than your{" "}
            <strong>SMTP Username</strong> ({smtpWithPassword?.username}). Admin notifications may work, but
            confirmation emails to customers often fail without SPF/DKIM for your From domain.
          </p>
          <p className="mt-2">
            Fix: set <strong>From Email</strong> to the same address as <strong>SMTP Username</strong>, or configure
            SPF/DKIM/DMARC for your From domain on your mail host. Then use the test form below with a Gmail address.
          </p>
        </div>
      ) : null}

      <div className="rounded-xl border bg-card p-6">
        <AdminServerForm action={saveSmtpSettingsAction} successToast="SMTP settings saved" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="host">SMTP Host</Label>
              <Input id="host" name="host" defaultValue={settings?.host ?? ""} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="port">SMTP Port</Label>
              <Input id="port" name="port" type="number" defaultValue={settings?.port ?? 587} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="encryption">Encryption</Label>
              <select
                id="encryption"
                name="encryption"
                defaultValue={settings?.encryption ?? SmtpEncryption.TLS}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value={SmtpEncryption.TLS}>TLS</option>
                <option value={SmtpEncryption.SSL}>SSL</option>
                <option value={SmtpEncryption.NONE}>None</option>
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="username">SMTP Username</Label>
              <Input id="username" name="username" defaultValue={settings?.username ?? ""} required />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="password">SMTP Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={settings?.hasPassword ? "Leave blank to keep current password" : "Required on first save"}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fromEmail">From Email</Label>
              <Input id="fromEmail" name="fromEmail" type="email" defaultValue={settings?.fromEmail ?? ""} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fromName">From Name</Label>
              <Input id="fromName" name="fromName" defaultValue={settings?.fromName ?? "PeanutSquare"} required />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="notificationEmail">Admin notification email</Label>
              <Input
                id="notificationEmail"
                name="notificationEmail"
                type="email"
                defaultValue={settings?.notificationEmail ?? ""}
                placeholder="Optional — falls back to ADMIN_ALERT_EMAIL or admin users"
              />
            </div>
          </div>
          <Button type="submit" variant="secondary" disabled={!keyConfigured}>
            Save settings
          </Button>
        </AdminServerForm>
      </div>

      <SmtpTestEmailForm defaultRecipient={settings?.notificationEmail ?? settings?.fromEmail ?? ""} />
    </div>
  );
}
