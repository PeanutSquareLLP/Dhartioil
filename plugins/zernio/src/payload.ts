import type { GbpPostOptions, SocialPostOptions, SocialPostTarget } from "./types";

export const GBP_CTA_TYPES = ["LEARN_MORE", "BOOK", "ORDER", "SHOP", "SIGN_UP", "CALL"] as const;
export const GBP_TOPIC_TYPES = ["STANDARD", "EVENT", "OFFER"] as const;

function httpsUrl(v: string | null | undefined): string | null {
  if (!v) return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Accepts "2026-10-20" or "2026-10-20T10:30". Returns Zernio's {date, time?}. */
function splitDateTime(v: string | null | undefined) {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(v.trim());
  if (!m) return null;
  return {
    date: { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) },
    time: m[4] ? { hours: Number(m[4]), minutes: Number(m[5]) } : undefined,
  };
}

/** Validates GBP fields. Returns a list of problems (empty when fine). */
export function validateGbpOptions(o: GbpPostOptions | null | undefined): string[] {
  if (!o) return [];
  const errs: string[] = [];
  if (o.ctaType && o.ctaType !== "CALL" && !httpsUrl(o.ctaUrl)) errs.push("Google Business Profile button needs an https:// link.");
  if (o.topicType === "EVENT" || o.topicType === "OFFER") {
    if (!o.eventTitle?.trim()) errs.push(`${o.topicType === "EVENT" ? "Event" : "Offer"} posts need a title.`);
    if (!splitDateTime(o.eventStart) || !splitDateTime(o.eventEnd)) errs.push("Event and offer posts need a start and end date.");
  }
  if (o.offerRedeemUrl && !httpsUrl(o.offerRedeemUrl)) errs.push("Offer link must start with https://.");
  return errs;
}

export function buildGbpPlatformData(o: GbpPostOptions): Record<string, unknown> {
  const d: Record<string, unknown> = { topicType: o.topicType };
  if (o.ctaType) {
    const url = httpsUrl(o.ctaUrl);
    d.callToAction = o.ctaType === "CALL" && !url ? { type: "CALL" } : { type: o.ctaType, url };
  }
  if (o.topicType === "EVENT" || o.topicType === "OFFER") {
    const s = splitDateTime(o.eventStart);
    const e = splitDateTime(o.eventEnd);
    if (s && e) {
      d.event = {
        title: (o.eventTitle ?? "").trim().slice(0, 58),
        schedule: {
          startDate: s.date,
          endDate: e.date,
          ...(s.time ? { startTime: s.time } : {}),
          ...(e.time ? { endTime: e.time } : {}),
        },
      };
    }
  }
  if (o.topicType === "OFFER") {
    const offer: Record<string, string> = {};
    if (o.offerCouponCode?.trim()) offer.couponCode = o.offerCouponCode.trim();
    const redeem = httpsUrl(o.offerRedeemUrl);
    if (redeem) offer.redeemOnlineUrl = redeem;
    if (o.offerTerms?.trim()) offer.termsConditions = o.offerTerms.trim();
    d.offer = offer;
  }
  if (o.locationId?.trim()) d.locationId = o.locationId.trim();
  return d;
}

function mediaType(url: string): "image" | "video" | "document" | undefined {
  const p = url.split("?")[0]!.toLowerCase();
  if (/\.(jpe?g|png|webp|gif)$/.test(p)) return "image";
  if (/\.(mp4|mov|m4v|webm|avi)$/.test(p)) return "video";
  if (/\.pdf$/.test(p)) return "document";
  return undefined;
}

export type BuildPostInput = {
  content: string;
  mediaUrls: string[];
  targets: SocialPostTarget[];
  options: SocialPostOptions;
  /** "YYYY-MM-DDTHH:mm" local wall time in `timezone`, or a full ISO string. */
  scheduledFor: string | null;
  timezone: string;
  /** Echoed back by Zernio on reads and webhooks. */
  cmsPostId: string;
};

/** Body for POST /v1/posts. */
export function buildZernioPostBody(input: BuildPostInput): Record<string, unknown> {
  const mediaItems = input.mediaUrls
    .map((u) => httpsUrl(u))
    .filter((u): u is string => !!u)
    .map((url) => {
      const type = mediaType(url);
      return type ? { url, type } : { url };
    });

  const platforms = input.targets.map((t) => {
    const entry: Record<string, unknown> = { platform: t.platform, accountId: t.zernioAccountId };
    if (t.platform === "googlebusiness" && input.options.gbp) {
      entry.platformSpecificData = buildGbpPlatformData(input.options.gbp);
      // Google allows one image per post.
      const img = mediaItems.find((m) => (m as { type?: string }).type === "image");
      if (mediaItems.length > 1) entry.customMedia = img ? [img] : [];
    }
    if (t.platform === "linkedin" && input.options.linkedinOrganizationUrn?.trim()) {
      entry.platformSpecificData = { organizationUrn: input.options.linkedinOrganizationUrn.trim() };
    }
    return entry;
  });

  const body: Record<string, unknown> = {
    content: input.content,
    platforms,
    timezone: input.timezone,
    metadata: { source: "cms", cmsPostId: input.cmsPostId },
  };
  if (mediaItems.length) body.mediaItems = mediaItems;
  if (input.scheduledFor) body.scheduledFor = input.scheduledFor;
  else body.publishNow = true;
  return body;
}
