import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KNOWN_BAD_USER_AGENTS } from "@peanutsquare/plugin-security/server";
import { extractClientIp } from "@/lib/forms/spam-guard";
import { isSecurityKillSwitchOn, loadSecuritySettings, lookupCountryCode, readBlockLog } from "@/lib/plugins/security-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { clearSecurityLogAction, saveSecuritySettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

const textarea = "w-full rounded-md border bg-background px-3 py-2 font-mono text-sm";
const select = "h-9 rounded-md border bg-background px-2 text-sm";

function Check({ name, label, checked, help }: { name: string; label: string; checked: boolean; help?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={checked} className="mt-1" />
      <span>
        <span className="font-medium">{label}</span>
        {help ? <span className="block text-xs text-muted-foreground">{help}</span> : null}
      </span>
    </label>
  );
}

export default async function SecurityPluginPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "view")) redirect("/admin");
  const canEdit = contextHasPermission(ctx, "plugins", "update");

  const sp = (await props.searchParams) ?? {};
  const [s, log, h] = await Promise.all([loadSecuritySettings(), readBlockLog(), headers()]);
  const myIp = extractClientIp(h);
  const myCountry = lookupCountryCode(myIp);
  const killSwitch = isSecurityKillSwitchOn();

  return (
    <div className="max-w-5xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/plugins" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Security firewall</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Block IPs and countries, rate-limit requests, stop known scanners and add security headers. Start in monitor mode, check the log, then switch to enforce.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Your IP: <code className="rounded bg-muted px-1">{myIp ?? "unknown"}</code>
          {myCountry ? ` (${myCountry})` : ""}. Add it to the allowlist before enforcing country rules.
        </p>
      </div>

      {killSwitch ? <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">SECURITY_PLUGIN_DISABLED=1 is set on this server, so the firewall is off regardless of these settings.</p> : null}
      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved. They apply within 15 seconds.</p> : null}
      {sp.cleared ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Log cleared.</p> : null}
      {sp.error === "forbidden" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}
      {sp.error === "ip" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">Not a valid IP or CIDR: {String(sp.bad ?? "")}. Nothing was saved.</p> : null}

      <form action={saveSecuritySettingsAction} className="space-y-6">
        <fieldset disabled={!canEdit} className="space-y-6">
          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">General</h2>
            <Check name="enabled" label="Enable firewall" checked={s.enabled} />
            <div className="flex items-center gap-2 text-sm">
              <Label htmlFor="sec-mode">Mode</Label>
              <select id="sec-mode" name="mode" defaultValue={s.mode} className={select}>
                <option value="monitor">Monitor (log only, never block)</option>
                <option value="enforce">Enforce (block)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec-protected">Protected paths (one per line)</Label>
              <textarea id="sec-protected" name="protectedPaths" rows={3} className={textarea} defaultValue={s.protectedPaths.join("\n")} />
              <p className="text-xs text-muted-foreground">Country, bot and rate rules never apply here, so admins can always sign in. Only the IP blocklist does.</p>
            </div>
          </section>

          <section className="grid gap-4 rounded-lg border bg-card p-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sec-allow">IP allowlist</Label>
              <textarea id="sec-allow" name="allowIps" rows={5} className={textarea} defaultValue={s.allowIps.join("\n")} placeholder={"203.0.113.10\n198.51.100.0/24"} />
              <p className="text-xs text-muted-foreground">IPs or CIDR ranges that skip every rule.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec-block">IP blocklist</Label>
              <textarea id="sec-block" name="blockIps" rows={5} className={textarea} defaultValue={s.blockIps.join("\n")} />
              <p className="text-xs text-muted-foreground">Always blocked (IPv4, IPv6, CIDR).</p>
            </div>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Countries</h2>
            <div className="flex items-center gap-2 text-sm">
              <Label htmlFor="sec-cm">Rule</Label>
              <select id="sec-cm" name="countryMode" defaultValue={s.countryMode} className={select}>
                <option value="off">Off</option>
                <option value="block">Block the listed countries</option>
                <option value="allow">Allow only the listed countries</option>
              </select>
            </div>
            <Input name="countries" defaultValue={s.countries.join(", ")} placeholder="Two-letter codes, e.g. CN, RU" />
            <p className="text-xs text-muted-foreground">Uses the free GeoIP database bundled with the site (geoip-lite), no API key. Visitors whose country can&apos;t be found are allowed.</p>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Rate limits</h2>
            <Check name="rateLimitEnabled" label="Enable rate limits" checked={s.rateLimitEnabled} />
            <textarea name="rateLimits" rows={5} className={textarea} defaultValue={s.rateLimits.map((r) => `${r.path} ${r.max} ${r.windowSeconds}`).join("\n")} />
            <p className="text-xs text-muted-foreground">One rule per line: <code>path max seconds</code>. The longest matching path wins; <code>*</code> covers everything else. Counts are per IP.</p>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Bots</h2>
            <Check name="blockBadBots" label="Block known scanner and abusive user agents" checked={s.blockBadBots} help={`Built in: ${KNOWN_BAD_USER_AGENTS.join(", ")}. Google, Bing and social previews are not affected.`} />
            <Input name="extraBadUserAgents" defaultValue={s.extraBadUserAgents.join(", ")} placeholder="Extra user-agent words to block, comma separated" />
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Security headers</h2>
            <Check name="headers.hsts" label="Strict-Transport-Security (HSTS)" checked={s.headers.hsts} help="Only turn on once every subdomain serves HTTPS." />
            <div className="flex items-center gap-2 text-sm">
              <Label htmlFor="sec-hsts">HSTS max-age (seconds)</Label>
              <Input id="sec-hsts" name="headers.hstsMaxAge" type="number" className="w-40" defaultValue={s.headers.hstsMaxAge} />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Label htmlFor="sec-fo">X-Frame-Options</Label>
              <select id="sec-fo" name="headers.frameOptions" defaultValue={s.headers.frameOptions} className={select}>
                <option value="off">Leave as is</option>
                <option value="SAMEORIGIN">SAMEORIGIN</option>
                <option value="DENY">DENY</option>
              </select>
            </div>
            <Check name="headers.noSniff" label="X-Content-Type-Options: nosniff" checked={s.headers.noSniff} />
            <Check name="headers.hidePoweredBy" label="Remove X-Powered-By" checked={s.headers.hidePoweredBy} />
            <Input name="headers.referrerPolicy" defaultValue={s.headers.referrerPolicy} placeholder="Referrer-Policy, e.g. strict-origin-when-cross-origin (empty = leave as is)" />
            <Input name="headers.permissionsPolicy" defaultValue={s.headers.permissionsPolicy} placeholder="Permissions-Policy, e.g. camera=(), microphone=(), geolocation=()" />
          </section>

          <section className="flex items-center gap-2 text-sm">
            <Label htmlFor="sec-ret">Keep last</Label>
            <Input id="sec-ret" name="logRetention" type="number" className="w-28" defaultValue={s.logRetention} />
            <span>blocked requests in the log</span>
          </section>

          {canEdit ? <Button type="submit">Save settings</Button> : <p className="text-sm text-muted-foreground">You can view these settings but not change them.</p>}
        </fieldset>
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Blocked and flagged requests</h2>
          {canEdit && log.length ? (
            <form action={clearSecurityLogAction}>
              <Button type="submit" variant="outline" size="sm">Clear log</Button>
            </form>
          ) : null}
        </div>
        {log.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing logged yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50">
                <tr>
                  {["Time (UTC)", "IP", "Country", "Request", "Reason", "Action", "User agent"].map((t) => (
                    <th key={t} className="px-3 py-2 font-medium">{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {log.slice(0, 200).map((e, i) => (
                  <tr key={`${e.at}-${i}`} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{e.at.replace("T", " ").slice(0, 19)}</td>
                    <td className="px-3 py-2 font-mono">{e.ip}</td>
                    <td className="px-3 py-2">{e.country ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{e.method} {e.path}</td>
                    <td className="px-3 py-2">{e.detail}</td>
                    <td className="px-3 py-2">{e.enforced ? "Blocked" : "Logged"}</td>
                    <td className="max-w-xs truncate px-3 py-2" title={e.userAgent}>{e.userAgent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
