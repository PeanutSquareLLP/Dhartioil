/**
 * Portable consent evaluation for marketing tags.
 * Operates without hard dependencies on any specific consent UI package,
 * reading standard storage keys or accepting custom gate overrides.
 */

export const COOKIE_CONSENT_COOKIE_NAME = "ps-cookie-consent";
export const COOKIE_CONSENT_STORAGE_KEY = "ps-cookie-consent";

export type ConsentPredicate = () => boolean;

let customAnalyticsGate: ConsentPredicate | null = null;
let customMarketingGate: ConsentPredicate | null = null;

export interface ConfigureConsentGateOptions {
  analytics?: ConsentPredicate;
  marketing?: ConsentPredicate;
}

/**
 * Optionally override how analytics or marketing consent is verified (e.g. for OneTrust, CookieYes, or custom state).
 */
export function configureConsentGate(options: ConfigureConsentGateOptions): void {
  if (options.analytics !== undefined) customAnalyticsGate = options.analytics;
  if (options.marketing !== undefined) customMarketingGate = options.marketing;
}

export interface StoredConsentSnapshot {
  analytics: boolean;
  marketing: boolean;
  decided: boolean;
}

/**
 * Inspects document.cookie or localStorage for standard consent flags.
 */
export function readStoredConsent(
  storageKey: string = COOKIE_CONSENT_STORAGE_KEY,
  cookieName: string = COOKIE_CONSENT_COOKIE_NAME,
): StoredConsentSnapshot | null {
  if (typeof window === "undefined") return null;

  try {
    const fromStorage = window.localStorage.getItem(storageKey);
    if (fromStorage) {
      const parsed = JSON.parse(fromStorage);
      return {
        analytics: Boolean(parsed.analytics),
        marketing: Boolean(parsed.marketing),
        decided: Boolean(parsed.decided),
      };
    }
  } catch {
    // ignore
  }

  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${cookieName}=`));
    if (match) {
      const val = decodeURIComponent(match.slice(cookieName.length + 1));
      const parsed = JSON.parse(val);
      return {
        analytics: Boolean(parsed.analytics),
        marketing: Boolean(parsed.marketing),
        decided: Boolean(parsed.decided),
      };
    }
  } catch {
    // ignore
  }

  return null;
}

export function hasAnalyticsConsent(): boolean {
  if (customAnalyticsGate) return customAnalyticsGate();
  const state = readStoredConsent();
  return Boolean(state?.decided && state.analytics);
}

export function hasMarketingConsent(): boolean {
  if (customMarketingGate) return customMarketingGate();
  const state = readStoredConsent();
  return Boolean(state?.decided && state.marketing);
}
