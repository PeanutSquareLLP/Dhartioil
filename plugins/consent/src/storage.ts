import type { CookieConsentPreferences, CookieConsentState } from "./types";

export const COOKIE_CONSENT_STORAGE_KEY = "ps-cookie-consent";
export const COOKIE_CONSENT_COOKIE_NAME = "ps-cookie-consent";
/** Window event fired after a consent choice is stored. */
export const COOKIE_CONSENT_CHANGE_EVENT = "ps-cookie-consent-change";

export interface WriteConsentOptions {
  storageKey?: string;
  cookieName?: string;
  maxAgeSeconds?: number;
}

export function parseCookieConsent(raw: string | null | undefined): CookieConsentState | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed !== "object" || parsed === null) return null;
    return {
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      decided: Boolean(parsed.decided),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return null;
  }
}

export function readConsentFromDocumentCookie(
  cookieName: string = COOKIE_CONSENT_COOKIE_NAME,
): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${cookieName}=`));
  if (!match) return null;
  const value = decodeURIComponent(match.slice(cookieName.length + 1));
  return parseCookieConsent(value);
}

export function readConsentFromLocalStorage(
  storageKey: string = COOKIE_CONSENT_STORAGE_KEY,
): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    return parseCookieConsent(window.localStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

export function writeConsent(
  state: CookieConsentState,
  options: WriteConsentOptions = {},
): void {
  if (typeof window === "undefined") return;
  const storageKey = options.storageKey || COOKIE_CONSENT_STORAGE_KEY;
  const cookieName = options.cookieName || COOKIE_CONSENT_COOKIE_NAME;
  const maxAge = options.maxAgeSeconds ?? 60 * 60 * 24 * 365;

  const payload = JSON.stringify(state);
  try {
    window.localStorage.setItem(storageKey, payload);
  } catch {
    // ignore quota / private mode
  }

  document.cookie = `${cookieName}=${encodeURIComponent(payload)}; path=/; max-age=${maxAge}; SameSite=Lax`;

  // Let GTM/tag triggers gate on these flags (analytics vs marketing).
  try {
    const w = window as Window & { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({
      event: "ps_consent_update",
      analytics_consent: state.analytics ? "granted" : "denied",
      marketing_consent: state.marketing ? "granted" : "denied",
    });
  } catch {
    // ignore
  }

  // Notify same-tab listeners (e.g. the home popup waits for a consent choice).
  try {
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGE_EVENT, { detail: state }));
  } catch {
    // ignore
  }
}

export function acceptAllConsent(options?: WriteConsentOptions): CookieConsentState {
  const next: CookieConsentState = {
    analytics: true,
    marketing: true,
    decided: true,
    updatedAt: new Date().toISOString(),
  };
  writeConsent(next, options);
  return next;
}

export function rejectAllConsent(options?: WriteConsentOptions): CookieConsentState {
  const next: CookieConsentState = {
    analytics: false,
    marketing: false,
    decided: true,
    updatedAt: new Date().toISOString(),
  };
  writeConsent(next, options);
  return next;
}

export function saveCustomConsent(
  prefs: CookieConsentPreferences,
  options?: WriteConsentOptions,
): CookieConsentState {
  const next: CookieConsentState = {
    analytics: prefs.analytics,
    marketing: prefs.marketing,
    decided: true,
    updatedAt: new Date().toISOString(),
  };
  writeConsent(next, options);
  return next;
}

/** Server: parse Cookie header for marketing consent. */
export function hasMarketingConsentFromCookieHeader(
  cookieHeader: string | null | undefined,
  cookieName: string = COOKIE_CONSENT_COOKIE_NAME,
): boolean {
  if (!cookieHeader) return false;
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${cookieName}=`));
  if (!match) return false;
  const value = decodeURIComponent(match.slice(cookieName.length + 1));
  const state = parseCookieConsent(value);
  return Boolean(state?.decided && state.marketing);
}
