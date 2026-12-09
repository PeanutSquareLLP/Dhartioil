export type MetaStandardEvent =
  | "PageView"
  | "ViewContent"
  | "Lead"
  | "Schedule"
  | "Contact"
  | "CompleteRegistration"
  | "SubmitApplication"
  | "Purchase"
  | "AddToCart"
  | "InitiateCheckout"
  | (string & {});

export interface MetaCapiUserData {
  email?: string | null;
  phone?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  zip?: string | null;
  externalId?: string | null;
}

export interface SendMetaCapiEventInput {
  eventName: MetaStandardEvent;
  eventId: string;
  eventSourceUrl?: string | null;
  eventTime?: number;
  userData?: MetaCapiUserData;
  customData?: Record<string, unknown>;
  cookieHeader?: string | null;
  actionSource?:
    | "website"
    | "app"
    | "email"
    | "chat"
    | "phone_call"
    | "physical_store"
    | "system_generated"
    | "other";
}

export interface MetaCapiConfig {
  pixelId?: string | null;
  accessToken?: string | null;
  apiVersion?: string;
  testEventCode?: string | null;
  /**
   * If true or function, verifies marketing consent before sending.
   * Defaults to verifying via @peanutsquare/plugin-consent.
   */
  checkConsent?: boolean | ((cookieHeader: string | null | undefined) => boolean);
}

export interface MetaCapiResponse {
  success: boolean;
  eventsReceived?: number;
  fbtraceId?: string;
  error?: string;
  statusCode?: number;
}
