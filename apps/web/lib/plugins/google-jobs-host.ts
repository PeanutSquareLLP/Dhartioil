import { prisma, PublishStatus } from "@repo/db";
import {
  buildJobPostingJsonLd,
  DEFAULT_GOOGLE_JOBS_SETTINGS,
  parseGoogleJobsSettings,
  parseServiceAccount,
  readServiceAccountFromEnv,
  type ServiceAccountEnvVar,
  publishUrlNotification,
  toJobDescriptionHtml,
  type GoogleJobInput,
  type GoogleJobsSettings,
  type IndexingNotificationType,
  type IndexingResult,
  type JobPostingJsonLd,
} from "@peanutsquare/plugin-google-jobs/server";
import { smmGetSetting, smmUpsertSetting } from "@/modules/smm/smm-settings-store";

/**
 * Glue between the google-jobs plugin and this CMS. Settings live in `smm_settings`:
 * - `plugin.google-jobs.settings` JSON (see GoogleJobsSettings)
 * - `plugin.google-jobs.service_account` service-account JSON, encrypted with SMM_ENCRYPTION_KEY when set
 * - `plugin.google-jobs.indexing_log` last Indexing API results (JSON array, newest first)
 * `GOOGLE_JOBS_SERVICE_ACCOUNT_JSON` (or, when unset, the insights `GOOGLE_SERVICE_ACCOUNT_JSON`)
 * in the environment works as a fallback key. Raw JSON or base64 JSON are both accepted.
 */
const SETTINGS_KEY = "plugin.google-jobs.settings";
const SA_KEY = "plugin.google-jobs.service_account";
const LOG_KEY = "plugin.google-jobs.indexing_log";

export function siteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://www.peanutsquare.com").replace(/\/+$/, "");
}

/** Public job page: the apply page shows the description and the application form. */
export function jobPageUrl(slug: string): string {
  return `${siteBaseUrl()}/careers/apply?job=${encodeURIComponent(slug)}`;
}

export async function loadGoogleJobsSettings(): Promise<GoogleJobsSettings> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_GOOGLE_JOBS_SETTINGS;
    return parseGoogleJobsSettings(JSON.parse(row.value) as Record<string, unknown>);
  } catch {
    return DEFAULT_GOOGLE_JOBS_SETTINGS;
  }
}

export async function saveGoogleJobsSettings(settings: GoogleJobsSettings) {
  const value = JSON.stringify(settings);
  await prisma.smmSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } });
}

async function storedServiceAccount(): Promise<string | null> {
  try {
    return (await smmGetSetting(prisma, SA_KEY))?.trim() || null;
  } catch {
    return null;
  }
}

export async function getServiceAccountSource(): Promise<{
  source: "settings" | "env" | null;
  email: string | null;
  envVar: ServiceAccountEnvVar | null;
}> {
  const stored = parseServiceAccount(await storedServiceAccount());
  if (stored) return { source: "settings", email: stored.client_email, envVar: null };
  const env = readServiceAccountFromEnv();
  if (env.sa) return { source: "env", email: env.sa.client_email, envVar: env.envVar };
  return { source: null, email: null, envVar: env.envVar };
}

export async function saveServiceAccountJson(json: string) {
  await smmUpsertSetting(prisma, SA_KEY, json.trim());
}

export async function clearServiceAccountJson() {
  await prisma.smmSetting.deleteMany({ where: { key: SA_KEY } });
}

export async function readIndexingLog(): Promise<IndexingResult[]> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: LOG_KEY } });
    const parsed = row?.value ? (JSON.parse(row.value) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as IndexingResult[]) : [];
  } catch {
    return [];
  }
}

async function appendIndexingLog(result: IndexingResult) {
  const value = JSON.stringify([result, ...(await readIndexingLog())].slice(0, 20));
  await prisma.smmSetting.upsert({ where: { key: LOG_KEY }, create: { key: LOG_KEY, value }, update: { value } });
}

/** Map a job_posts row (or the public shape) to the plugin's job input. */
export function toGoogleJobInput(row: {
  slug: string;
  title: string;
  description: string;
  type?: string | null;
  location?: string | null;
  department?: string | null;
  experience?: string | null;
  requirements?: unknown;
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  status?: string;
}): GoogleJobInput {
  const reqs = Array.isArray(row.requirements)
    ? row.requirements.filter((r): r is string => typeof r === "string" && r.trim().length > 0)
    : [];
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = toJobDescriptionHtml(row.description);
  const extra =
    (row.experience?.trim() ? `<p><strong>Experience:</strong> ${esc(row.experience.trim())}</p>` : "") +
    (reqs.length ? `<p><strong>Requirements</strong></p><ul>${reqs.map((r) => `<li>${esc(r.trim())}</li>`).join("")}</ul>` : "");
  return {
    slug: row.slug,
    title: row.title,
    description: body + extra,
    type: row.type,
    location: row.location,
    department: row.department,
    experience: row.experience,
    datePosted: row.createdAt,
    updatedAt: row.updatedAt,
    published: row.status === undefined ? true : row.status === PublishStatus.PUBLISHED,
    // The job model has no closing date or salary yet; validThrough uses the default validity.
    validThrough: null,
    salary: null,
  };
}

/** JobPosting JSON-LD for a published job page, or null. Never throws. */
export async function getJobPostingJsonLd(slug: string): Promise<JobPostingJsonLd | null> {
  try {
    const settings = await loadGoogleJobsSettings();
    if (!settings.enabled) return null;
    const row = await prisma.jobPost.findFirst({ where: { slug, status: PublishStatus.PUBLISHED } });
    if (!row) return null;
    return buildJobPostingJsonLd(toGoogleJobInput(row), settings, {
      siteUrl: siteBaseUrl(),
      url: jobPageUrl(row.slug),
      directApply: true,
    });
  } catch (e) {
    console.error("[google-jobs] could not build JobPosting markup", e);
    return null;
  }
}

/**
 * Notify the Google Indexing API about a job URL. Runs after the response
 * (via next/server `after`), so it never blocks or fails saving a job.
 */
export async function notifyGoogleIndexing(slug: string, type: IndexingNotificationType): Promise<void> {
  try {
    const settings = await loadGoogleJobsSettings();
    if (!settings.enabled || !settings.indexingEnabled) return;
    const sa =
      parseServiceAccount(await storedServiceAccount()) ?? readServiceAccountFromEnv().sa;
    const url = jobPageUrl(slug);
    const result: IndexingResult = sa
      ? await publishUrlNotification(sa, url, type)
      : { ok: false, url, type, error: "No service account configured", at: new Date().toISOString() };
    if (!result.ok) console.error("[google-jobs] Indexing API notification failed", result);
    await appendIndexingLog(result);
  } catch (e) {
    console.error("[google-jobs] Indexing API notification failed", e);
  }
}
