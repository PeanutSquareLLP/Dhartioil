import type { ReactNode } from "react";

export interface CookieConsentPreferences {
  analytics: boolean;
  marketing: boolean;
}

export interface CookieConsentState extends CookieConsentPreferences {
  decided: boolean;
  updatedAt: string;
}

export const DEFAULT_CONSENT: CookieConsentState = {
  analytics: false,
  marketing: false,
  decided: false,
  updatedAt: "",
};

export interface CookieConsentContextValue {
  consent: CookieConsentState;
  hydrated: boolean;
  /** Open preferences UI (manage panel) */
  preferencesOpen: boolean;
  setPreferencesOpen: (open: boolean) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: (prefs: CookieConsentPreferences) => void;
  openPreferences: () => void;
}

export interface CookieConsentProviderProps {
  children: ReactNode;
  storageKey?: string;
  cookieName?: string;
}

export interface CookieConsentBannerProps {
  /** Explicit pathname for gating checks (useful if router provides it). Fallback: window.location.pathname. */
  pathname?: string;
  /** Paths or path prefixes to exclude banner on. Defaults to ["/admin", "/login"]. */
  excludePaths?: string[];
  /** Custom heading in the initial banner. */
  bannerTitle?: string;
  /** Custom description text in the initial banner. */
  bannerText?: string;
  /** Custom heading in the preferences dialog. */
  preferencesTitle?: string;
  /** Custom description in the preferences dialog. */
  preferencesText?: string;
  /** Custom label for analytics cookies. */
  analyticsLabel?: string;
  /** Custom subtext for analytics cookies. */
  analyticsDescription?: string;
  /** Custom label for marketing cookies. */
  marketingLabel?: string;
  /** Custom subtext for marketing cookies. */
  marketingDescription?: string;
  /**
   * "full" (default): Accept all / Reject / Manage + preferences panel.
   * "simple": one-line notice with equal-weight Accept and Reject only; openPreferences()
   * (e.g. a footer "Cookie settings" link) reopens this same notice so the choice can be changed.
   */
  variant?: "full" | "simple";
  /** Optional privacy / cookie policy link shown after the banner text. */
  policyHref?: string;
  policyLabel?: string;
  /** Custom class name for the container. */
  className?: string;
}
