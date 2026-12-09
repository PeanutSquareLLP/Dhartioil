export type ZernioSettings = {
  /** Plugin master switch. Off by default. */
  enabled: boolean;
  /** IANA timezone used for scheduled posts, e.g. "Asia/Kolkata". */
  timezone: string;
  /** Zernio profile name created for this site on first connect. */
  profileName: string;
  /** When true, a post needs an approver before it is sent to Zernio. */
  requireApproval: boolean;
};

export type ZernioAccount = {
  zernioAccountId: string;
  platform: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type GbpTopicType = "STANDARD" | "EVENT" | "OFFER";
export type GbpCtaType = "LEARN_MORE" | "BOOK" | "ORDER" | "SHOP" | "SIGN_UP" | "CALL";

export type GbpPostOptions = {
  topicType: GbpTopicType;
  ctaType?: GbpCtaType | null;
  ctaUrl?: string | null;
  eventTitle?: string | null;
  /** ISO date-time or date strings. */
  eventStart?: string | null;
  eventEnd?: string | null;
  offerCouponCode?: string | null;
  offerRedeemUrl?: string | null;
  offerTerms?: string | null;
  /** "locations/{id}" for accounts with several locations. */
  locationId?: string | null;
};

export type SocialPostOptions = {
  gbp?: GbpPostOptions | null;
  /** urn:li:organization:123 to post as a LinkedIn company page. */
  linkedinOrganizationUrn?: string | null;
};

export type SocialPostTarget = { zernioAccountId: string; platform: string };

export type ZernioPostResult = {
  id: string;
  status: string;
  platforms: { platform: string; status: string; platformPostUrl?: string; errorMessage?: string }[];
};
