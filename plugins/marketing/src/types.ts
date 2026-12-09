export type MetaStandardEvent =
  | "PageView"
  | "ViewContent"
  | "Lead"
  | "Schedule"
  | "Contact"
  | "StartTrial"
  | "CompleteRegistration"
  | "SubmitApplication"
  | "Purchase"
  | "AddToCart"
  | "InitiateCheckout"
  | (string & {});

export type Ga4EventName =
  | "generate_lead"
  | "schedule"
  | "view_item"
  | "contact"
  | "start_trial"
  | "page_view"
  | (string & {});

export type ThankYouFormType = "consultation" | "contact" | "popup";

export interface ConversionEventBundle {
  metaEvents: MetaStandardEvent[];
  gaEvents: Array<{ name: Ga4EventName; params?: Record<string, unknown> }>;
}

export interface TrackMarketingEventOptions {
  metaEvent?: MetaStandardEvent;
  gaEvent?: Ga4EventName;
  params?: Record<string, unknown>;
  /** Shared id for Meta Pixel + CAPI dedupe */
  eventId?: string;
  /** Force marketing (Pixel) even when only analytics is needed for GA — default checks each channel */
  requireMarketing?: boolean;
  requireAnalytics?: boolean;
}

export interface UtmParameters {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  landing_url?: string;
  referrer?: string;
  captured_at?: string;
}

export interface ContentViewTrackerProps {
  contentName: string;
  contentId: string;
  contentCategory?: string | null;
  contentType?: string;
}

export interface LeadTrackingContext {
  cookieHeader?: string | null;
  userAgent?: string | null;
  eventSourceUrl?: string | null;
  clientIp?: string | null;
}
