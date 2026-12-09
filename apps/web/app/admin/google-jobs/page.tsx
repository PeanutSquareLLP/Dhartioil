import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma, PublishStatus } from "@repo/db";
import { buildJobPostingJsonLd, validateJobPosting } from "@peanutsquare/plugin-google-jobs";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getServiceAccountSource,
  jobPageUrl,
  loadGoogleJobsSettings,
  readIndexingLog,
  siteBaseUrl,
  toGoogleJobInput,
} from "@/lib/plugins/google-jobs-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { saveGoogleJobsSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function GoogleJobsPluginPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "view")) redirect("/admin");
  const canEdit = contextHasPermission(ctx, "plugins", "update");
  const sp = (await props.searchParams) ?? {};
  const [s, sa, log, jobs] = await Promise.all([
    loadGoogleJobsSettings(),
    getServiceAccountSource(),
    readIndexingLog(),
    prisma.jobPost
      .findMany({ where: { status: PublishStatus.PUBLISHED }, orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }] })
      .catch(() => []),
  ]);
  const encrypted = !!process.env.SMM_ENCRYPTION_KEY?.trim();
  const checks = jobs.map((job) => {
    const ld = buildJobPostingJsonLd(toGoogleJobInput(job), { ...s, enabled: true }, {
      siteUrl: siteBaseUrl(),
      url: jobPageUrl(job.slug),
      directApply: true,
    });
    return { job, ld, errors: ld ? validateJobPosting(ld) : ["No markup: organisation name missing, or the job is past its validity date"] };
  });

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/plugins" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Google for Jobs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Adds JobPosting structured data to each published <Link href="/admin/job-posts" className="underline">job post</Link> page,
          lists jobs in the sitemap, and can notify Google through the Indexing API.
        </p>
      </div>

      {sp.saved ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Settings saved.</p> : null}
      {sp.error === "forbidden" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">You don&apos;t have permission to change plugin settings.</p> : null}
      {sp.error === "key" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">That isn&apos;t a Google service-account JSON key. Nothing was saved for the key.</p> : null}

      <form action={saveGoogleJobsSettingsAction} className="space-y-6">
        <fieldset disabled={!canEdit} className="space-y-6">
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">General</h2>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="mt-1" />
              <span>
                <span className="font-medium">Enable Google for Jobs markup</span>
                <span className="block text-xs text-muted-foreground">Off by default. When on, open jobs get JobPosting markup and appear in the sitemap.</span>
              </span>
            </label>
            <div className="space-y-1.5 sm:w-1/2">
              <Label htmlFor="gj-days">Default validity (days)</Label>
              <Input id="gj-days" name="defaultValidityDays" type="number" min={1} max={365} defaultValue={s.defaultValidityDays} />
              <p className="text-xs text-muted-foreground">Jobs have no closing date, so the posting expires this many days after its last update. Re-save a job to extend it.</p>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Hiring organisation</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gj-org">Organisation name (required)</Label>
                <Input id="gj-org" name="orgName" defaultValue={s.orgName} placeholder="Dharti Industries" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gj-same">Website (sameAs)</Label>
                <Input id="gj-same" name="orgSameAs" defaultValue={s.orgSameAs} placeholder="https://www.peanutsquare.com" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="gj-logo">Logo URL</Label>
                <Input id="gj-logo" name="orgLogo" defaultValue={s.orgLogo} placeholder="/logo.png or https://…" />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Default job location</h2>
            <p className="text-xs text-muted-foreground">Used for on-site jobs. The town from the job&apos;s Location field wins; the street, region and postcode are only added when the town matches this one.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="gj-street">Street address</Label>
                <Input id="gj-street" name="streetAddress" defaultValue={s.streetAddress} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gj-city">City</Label>
                <Input id="gj-city" name="addressLocality" defaultValue={s.addressLocality} placeholder="Ahmedabad" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gj-region">State / region</Label>
                <Input id="gj-region" name="addressRegion" defaultValue={s.addressRegion} placeholder="Gujarat" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gj-pin">Postal code</Label>
                <Input id="gj-pin" name="postalCode" defaultValue={s.postalCode} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gj-country">Country code</Label>
                <Input id="gj-country" name="addressCountry" defaultValue={s.addressCountry} maxLength={2} placeholder="IN" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="gj-remote">Remote jobs: applicant countries</Label>
                <Input id="gj-remote" name="remoteCountries" defaultValue={s.remoteCountries.join(", ")} placeholder="IN" />
                <p className="text-xs text-muted-foreground">A job whose Type or Location says &quot;Remote&quot; (and not hybrid/office) is marked TELECOMMUTE for these countries.</p>
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-semibold">Google Indexing API</h2>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="indexingEnabled" defaultChecked={s.indexingEnabled} className="mt-1" />
              <span>
                <span className="font-medium">Notify Google when a job is published, updated, unpublished or deleted</span>
                <span className="block text-xs text-muted-foreground">Off by default. Runs after the job is saved and never blocks saving; failures are logged below.</span>
              </span>
            </label>
            <p className="text-sm text-muted-foreground">
              Service account:{" "}
              {sa.source === "settings" ? `saved in plugin settings (${sa.email})` : sa.source === "env" ? `using ${sa.envVar} from the server environment (${sa.email})` : sa.envVar ? `${sa.envVar} is set but is not a valid service-account key (raw or base64 JSON)` : "not set (set GOOGLE_JOBS_SERVICE_ACCOUNT_JSON, or GOOGLE_SERVICE_ACCOUNT_JSON is reused when set)"}
              {sa.source === "settings" && !encrypted ? " (stored unencrypted: set SMM_ENCRYPTION_KEY on the server to encrypt it)" : ""}.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="gj-sa">New service-account JSON key</Label>
              <textarea id="gj-sa" name="serviceAccountJson" rows={4} autoComplete="off" className="w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" placeholder="Paste the JSON key or the same JSON base64-encoded. Leave blank to keep the current key" />
              <p className="text-xs text-muted-foreground">The key is never shown again here. Add the service account&apos;s email as an Owner of this site in Search Console.</p>
            </div>
            {sa.source === "settings" ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="clearServiceAccount" /> Remove the saved key
              </label>
            ) : null}
            {log.length ? (
              <div className="space-y-1 pt-2">
                <h3 className="text-sm font-medium">Recent notifications</h3>
                <ul className="space-y-1 text-xs">
                  {log.slice(0, 10).map((r, i) => (
                    <li key={i} className={r.ok ? "text-emerald-700" : "text-red-700"}>
                      {new Date(r.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {r.type} · {r.url} · {r.ok ? "OK" : `failed${r.status ? ` (${r.status})` : ""}: ${r.error ?? ""}`}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          {canEdit ? <Button type="submit">Save settings</Button> : null}
        </fieldset>
      </form>

      <section className="space-y-2 rounded-lg border bg-card p-4 text-sm">
        <h2 className="font-semibold">Markup check for published jobs</h2>
        {checks.length === 0 ? <p className="text-muted-foreground">No published jobs.</p> : null}
        <ul className="space-y-1">
          {checks.map(({ job, errors }) => (
            <li key={job.id}>
              <a href={jobPageUrl(job.slug)} target="_blank" rel="noreferrer" className="underline">{job.title}</a>{" "}
              {errors.length === 0 ? <span className="text-emerald-700">eligible</span> : <span className="text-red-700">{errors.join("; ")}</span>}
            </li>
          ))}
        </ul>
        <p className="pt-2 text-xs text-muted-foreground">
          Confirm a live page with Google&apos;s Rich Results Test (search.google.com/test/rich-results).
        </p>
      </section>
    </div>
  );
}
