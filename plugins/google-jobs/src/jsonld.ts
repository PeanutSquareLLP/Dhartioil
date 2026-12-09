import type { GoogleJobInput, GoogleJobsSettings, JobPostingJsonLd } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const HTML_TAG_RE = /<\/?(p|br|ul|ol|li|h[1-6]|strong|b|em|i|u|a|div|span|blockquote|table|tr|td|th|hr|pre|code)\b[^>]*>/i;

/** True when the text uses real formatting tags (not just a stray "<" in plain text). */
export function looksLikeHtml(text: string): boolean {
  return HTML_TAG_RE.test(text);
}

/**
 * Google requires an HTML description. Keep basic formatting tags, drop
 * scripts, styles, iframes and event-handler attributes. Plain text becomes
 * <p> paragraphs with <br> line breaks.
 */
export function toJobDescriptionHtml(input: string): string {
  const text = (input ?? "").trim();
  if (!text) return "";
  if (!looksLikeHtml(text)) {
    return text
      .split(/\n{2,}/)
      .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }
  return text
    .replace(/<(script|style|iframe|object|embed|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|link|meta)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "");
}

const EMPLOYMENT_TYPES: [RegExp, string][] = [
  [/intern/i, "INTERN"],
  [/part[\s-]?time/i, "PART_TIME"],
  [/full[\s-]?time|permanent/i, "FULL_TIME"],
  [/contract|freelance|consult/i, "CONTRACTOR"],
  [/temp/i, "TEMPORARY"],
  [/volunteer/i, "VOLUNTEER"],
  [/per[\s-]?diem/i, "PER_DIEM"],
];

export function mapEmploymentType(type: string | null | undefined): string[] {
  const t = type ?? "";
  const out = EMPLOYMENT_TYPES.filter(([re]) => re.test(t)).map(([, v]) => v);
  return Array.from(new Set(out));
}

const REMOTE_RE = /\b(remote|work from home|wfh|anywhere|telecommute)\b/i;
const HYBRID_RE = /\b(hybrid|on[\s-]?site|office)\b/i;

/** Fully remote when type or location says remote and nothing says hybrid/office. */
export function isRemoteJob(job: Pick<GoogleJobInput, "type" | "location">): boolean {
  const s = `${job.type ?? ""} ${job.location ?? ""}`;
  return REMOTE_RE.test(s) && !HYBRID_RE.test(s);
}

function absoluteUrl(value: string, siteUrl: string): string {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${siteUrl.replace(/\/+$/, "")}/${value.replace(/^\/+/, "")}`;
}

/** The town from a free-text location like "Ahmedabad, Gujarat" or "Ahmedabad / Remote". */
function localityFromJob(location: string | null | undefined): string {
  const first = (location ?? "").split(/[\/|,;(]/)[0]?.trim() ?? "";
  return REMOTE_RE.test(first) || HYBRID_RE.test(first) ? "" : first;
}

export type BuildJobPostingOptions = {
  /** Public origin, e.g. https://sas.peanutsquare.com */
  siteUrl: string;
  /** Absolute URL of the job page. */
  url: string;
  /** True when the application form is on the job page itself. */
  directApply: boolean;
  now?: Date;
};

export function computeValidThrough(job: GoogleJobInput, settings: GoogleJobsSettings): Date | null {
  const explicit = toDate(job.validThrough);
  if (explicit) return explicit;
  const base = toDate(job.updatedAt) ?? toDate(job.datePosted);
  return base ? new Date(base.getTime() + settings.defaultValidityDays * DAY_MS) : null;
}

/**
 * Map a job to schema.org JobPosting. Returns null when the plugin is off or
 * the job must not carry markup (unpublished, closed or expired).
 */
export function buildJobPostingJsonLd(
  job: GoogleJobInput,
  settings: GoogleJobsSettings,
  opts: BuildJobPostingOptions,
): JobPostingJsonLd | null {
  if (!settings.enabled || !job.published || job.closed) return null;
  const now = opts.now ?? new Date();
  const datePosted = toDate(job.datePosted);
  const validThrough = computeValidThrough(job, settings);
  if (!datePosted || !validThrough || validThrough.getTime() <= now.getTime()) return null;

  const description = toJobDescriptionHtml(job.description);
  const orgName = settings.orgName.trim();
  if (!job.title.trim() || !description || !orgName) return null;

  const hiringOrganization: Record<string, unknown> = { "@type": "Organization", name: orgName };
  if (settings.orgSameAs) hiringOrganization.sameAs = absoluteUrl(settings.orgSameAs, opts.siteUrl);
  if (settings.orgLogo) hiringOrganization.logo = absoluteUrl(settings.orgLogo, opts.siteUrl);

  const ld: JobPostingJsonLd = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title.trim(),
    description,
    identifier: { "@type": "PropertyValue", name: orgName, value: job.slug },
    datePosted: datePosted.toISOString(),
    validThrough: validThrough.toISOString(),
    hiringOrganization,
    url: opts.url,
    directApply: opts.directApply,
  };

  const employmentType = mapEmploymentType(job.type);
  if (employmentType.length === 1) ld.employmentType = employmentType[0];
  else if (employmentType.length > 1) ld.employmentType = employmentType;

  const remote = isRemoteJob(job);
  if (remote) {
    ld.jobLocationType = "TELECOMMUTE";
    const countries = settings.remoteCountries.length ? settings.remoteCountries : [settings.addressCountry];
    const reqs = countries.map((c) => ({ "@type": "Country", name: c }));
    ld.applicantLocationRequirements = reqs.length === 1 ? reqs[0] : reqs;
  } else {
    const address: Record<string, unknown> = { "@type": "PostalAddress" };
    const locality = localityFromJob(job.location) || settings.addressLocality;
    const sameTown = locality.toLowerCase() === settings.addressLocality.toLowerCase();
    if (settings.streetAddress && sameTown) address.streetAddress = settings.streetAddress;
    if (locality) address.addressLocality = locality;
    if (settings.addressRegion && sameTown) address.addressRegion = settings.addressRegion;
    if (settings.postalCode && sameTown) address.postalCode = settings.postalCode;
    address.addressCountry = settings.addressCountry;
    ld.jobLocation = { "@type": "Place", address };
  }

  const s = job.salary;
  if (s && s.currency && (s.value != null || s.minValue != null || s.maxValue != null)) {
    const value: Record<string, unknown> = { "@type": "QuantitativeValue", unitText: s.unitText ?? "YEAR" };
    if (s.value != null) value.value = s.value;
    if (s.minValue != null) value.minValue = s.minValue;
    if (s.maxValue != null) value.maxValue = s.maxValue;
    ld.baseSalary = { "@type": "MonetaryAmount", currency: s.currency, value };
  }

  for (const k of Object.keys(ld)) if (ld[k] === undefined) delete ld[k];
  return ld;
}

/**
 * Check Google's required JobPosting properties. Returns a list of problems;
 * empty means the markup is eligible.
 */
export function validateJobPosting(ld: Record<string, unknown> | null): string[] {
  if (!ld) return ["no markup"];
  const errors: string[] = [];
  if (!ld.title || typeof ld.title !== "string") errors.push("title is missing");
  if (!ld.description || typeof ld.description !== "string") errors.push("description is missing");
  if (!ld.datePosted || Number.isNaN(Date.parse(String(ld.datePosted)))) errors.push("datePosted is missing or invalid");
  const org = ld.hiringOrganization as Record<string, unknown> | undefined;
  if (!org || !org.name) errors.push("hiringOrganization.name is missing");
  const loc = ld.jobLocation as { address?: Record<string, unknown> } | undefined;
  const remoteOk = ld.jobLocationType === "TELECOMMUTE" && !!ld.applicantLocationRequirements;
  if (!remoteOk) {
    if (!loc?.address) errors.push("jobLocation (or TELECOMMUTE + applicantLocationRequirements) is missing");
    else if (!loc.address.addressCountry) errors.push("jobLocation.address.addressCountry is missing");
  }
  if (ld.validThrough && Number.isNaN(Date.parse(String(ld.validThrough)))) errors.push("validThrough is invalid");
  return errors;
}

/** Serialise for a <script type="application/ld+json"> tag without allowing </script> breakout. */
export function serializeJsonLd(ld: unknown): string {
  return JSON.stringify(ld)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
