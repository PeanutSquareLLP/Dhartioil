import type { Prisma } from "@repo/db";
import {
  buildZernioPostBody,
  GBP_CTA_TYPES,
  GBP_TOPIC_TYPES,
  MEDIA_REQUIRED_PLATFORMS,
  validateGbpOptions,
  zernioPlatformLabel,
  type GbpCtaType,
  type GbpTopicType,
  type SocialPostOptions,
  type SocialPostTarget,
  type ZernioPostResult,
} from "@peanutsquare/plugin-zernio/server";
import { wallTimeToDate } from "./tz";

export const SOCIAL_POST_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "PARTIAL",
  "FAILED",
  "CANCELLED",
] as const;
export type SocialPostStatus = (typeof SOCIAL_POST_STATUSES)[number];

export const STATUS_LABEL: Record<SocialPostStatus, string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Waiting for approval",
  APPROVED: "Approved",
  SCHEDULED: "Scheduled in Zernio",
  PUBLISHED: "Published",
  PARTIAL: "Partly published",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export const STATUS_CLASS: Record<SocialPostStatus, string> = {
  DRAFT: "bg-muted text-foreground",
  PENDING_APPROVAL: "bg-amber-100 text-amber-900",
  APPROVED: "bg-sky-100 text-sky-900",
  SCHEDULED: "bg-indigo-100 text-indigo-900",
  PUBLISHED: "bg-emerald-100 text-emerald-900",
  PARTIAL: "bg-orange-100 text-orange-900",
  FAILED: "bg-red-100 text-red-900",
  CANCELLED: "bg-zinc-200 text-zinc-700",
};

/** Statuses that can still be edited in the CMS. Editing sends the post back to Draft. */
export const EDITABLE_STATUSES = new Set<string>(["DRAFT", "PENDING_APPROVAL", "APPROVED", "FAILED", "CANCELLED"]);

export function asStatus(s: string): SocialPostStatus {
  return (SOCIAL_POST_STATUSES as readonly string[]).includes(s) ? (s as SocialPostStatus) : "DRAFT";
}

export function parseTargets(v: Prisma.JsonValue | null | undefined): SocialPostTarget[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((t): t is Prisma.JsonObject => !!t && typeof t === "object" && !Array.isArray(t))
    .map((t) => ({ zernioAccountId: String(t.zernioAccountId ?? ""), platform: String(t.platform ?? "") }))
    .filter((t) => t.zernioAccountId && t.platform);
}

export function parseMedia(v: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function parseOptions(v: Prisma.JsonValue | null | undefined): SocialPostOptions {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return v as unknown as SocialPostOptions;
}

export type ParsedPostForm = {
  title: string | null;
  content: string;
  mediaUrls: string[];
  targets: SocialPostTarget[];
  options: SocialPostOptions;
  scheduledFor: Date | null;
  errors: string[];
};

function s(form: FormData, k: string): string {
  const v = form.get(k);
  return typeof v === "string" ? v.trim() : "";
}

/** Parses the composer form. `accounts` is the list of connected channels the post may target. */
export function parsePostForm(
  form: FormData,
  accounts: { zernioAccountId: string; platform: string }[],
  timezone: string,
): ParsedPostForm {
  const errors: string[] = [];
  const byId = new Map(accounts.map((a) => [a.zernioAccountId, a]));
  const targets = form
    .getAll("target")
    .map(String)
    .map((id) => byId.get(id))
    .filter((a): a is { zernioAccountId: string; platform: string } => !!a)
    .map((a) => ({ zernioAccountId: a.zernioAccountId, platform: a.platform }));

  const content = s(form, "content").slice(0, 10000);
  const mediaUrls = s(form, "mediaUrls")
    .split(/\s+/)
    .map((u) => u.trim())
    .filter(Boolean)
    .slice(0, 10);
  for (const u of mediaUrls) if (!/^https:\/\//i.test(u)) errors.push(`Media links must start with https:// (${u.slice(0, 60)}).`);

  const when = s(form, "scheduledFor");
  const scheduledFor = when ? wallTimeToDate(when, timezone) : null;
  if (when && !scheduledFor) errors.push("Pick a valid date and time.");

  const options: SocialPostOptions = {};
  if (targets.some((t) => t.platform === "googlebusiness")) {
    const topic = s(form, "gbpTopicType") as GbpTopicType;
    const cta = s(form, "gbpCtaType") as GbpCtaType;
    options.gbp = {
      topicType: (GBP_TOPIC_TYPES as readonly string[]).includes(topic) ? topic : "STANDARD",
      ctaType: (GBP_CTA_TYPES as readonly string[]).includes(cta) ? cta : null,
      ctaUrl: s(form, "gbpCtaUrl") || null,
      eventTitle: s(form, "gbpEventTitle") || null,
      eventStart: s(form, "gbpEventStart") || null,
      eventEnd: s(form, "gbpEventEnd") || null,
      offerCouponCode: s(form, "gbpOfferCoupon") || null,
      offerRedeemUrl: s(form, "gbpOfferUrl") || null,
      offerTerms: s(form, "gbpOfferTerms") || null,
      locationId: s(form, "gbpLocationId") || null,
    };
    errors.push(...validateGbpOptions(options.gbp));
  }
  const urn = s(form, "linkedinOrganizationUrn");
  if (urn && targets.some((t) => t.platform === "linkedin")) {
    if (!/^urn:li:organization:\d+$/.test(urn)) errors.push("LinkedIn company page must look like urn:li:organization:123456.");
    options.linkedinOrganizationUrn = urn;
  }

  return { title: s(form, "title").slice(0, 191) || null, content, mediaUrls, targets, options, scheduledFor, errors };
}

/** Checks done right before a post is sent to Zernio. */
export function readinessProblems(p: {
  content: string;
  mediaUrls: string[];
  targets: SocialPostTarget[];
  options: SocialPostOptions;
  scheduledFor: Date | null;
}): string[] {
  const out: string[] = [];
  if (!p.targets.length) out.push("Pick at least one channel.");
  if (!p.content.trim()) out.push("Write the post text.");
  if (!p.scheduledFor) out.push("Pick a date and time.");
  else if (p.scheduledFor.getTime() < Date.now() + 60_000) out.push("The scheduled time is in the past. Pick a later time.");
  const needMedia = p.targets.filter((t) => MEDIA_REQUIRED_PLATFORMS.has(t.platform));
  if (needMedia.length && !p.mediaUrls.length) {
    out.push(`${[...new Set(needMedia.map((t) => zernioPlatformLabel(t.platform)))].join(", ")} need an image or video link.`);
  }
  if (p.targets.some((t) => t.platform === "googlebusiness")) out.push(...validateGbpOptions(p.options.gbp));
  const badMedia = p.mediaUrls.filter((u) => !/^https:\/\//i.test(u));
  if (badMedia.length) out.push("Media links must start with https://.");
  const urn = p.options.linkedinOrganizationUrn;
  if (urn && !/^urn:li:organization:\d+$/.test(urn)) out.push("LinkedIn company page must look like urn:li:organization:123456.");
  return out;
}

export function zernioBody(p: {
  id: string;
  content: string;
  mediaUrls: string[];
  targets: SocialPostTarget[];
  options: SocialPostOptions;
  scheduledFor: Date;
  timezone: string;
}) {
  return buildZernioPostBody({
    content: p.content,
    mediaUrls: p.mediaUrls,
    targets: p.targets,
    options: p.options,
    scheduledFor: p.scheduledFor.toISOString(),
    timezone: p.timezone,
    cmsPostId: p.id,
  });
}

export function statusFromZernio(r: ZernioPostResult): SocialPostStatus {
  switch (r.status.toLowerCase()) {
    case "published":
      return "PUBLISHED";
    case "partial":
      return "PARTIAL";
    case "failed":
      return "FAILED";
    case "cancelled":
      return "CANCELLED";
    default:
      return "SCHEDULED";
  }
}
