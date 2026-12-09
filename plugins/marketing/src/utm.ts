import type { UtmParameters } from "./types";

export const UTM_STORAGE_KEY = "ps-marketing-utm";

/**
 * Extracts standard UTM and campaign parameters from a URL or query string.
 */
export function parseUtmParams(
  urlOrSearch?: string | URLSearchParams,
): UtmParameters | null {
  if (typeof window === "undefined" && !urlOrSearch) return null;

  let searchParams: URLSearchParams;
  if (!urlOrSearch && typeof window !== "undefined") {
    searchParams = new URLSearchParams(window.location.search);
  } else if (typeof urlOrSearch === "string") {
    if (urlOrSearch.includes("?")) {
      searchParams = new URLSearchParams(urlOrSearch.split("?")[1]);
    } else {
      searchParams = new URLSearchParams(urlOrSearch);
    }
  } else if (urlOrSearch instanceof URLSearchParams) {
    searchParams = urlOrSearch;
  } else {
    return null;
  }

  const utm_source = searchParams.get("utm_source")?.trim();
  const utm_medium = searchParams.get("utm_medium")?.trim();
  const utm_campaign = searchParams.get("utm_campaign")?.trim();
  const utm_term = searchParams.get("utm_term")?.trim();
  const utm_content = searchParams.get("utm_content")?.trim();

  if (!utm_source && !utm_medium && !utm_campaign && !utm_term && !utm_content) {
    return null;
  }

  return {
    utm_source: utm_source || undefined,
    utm_medium: utm_medium || undefined,
    utm_campaign: utm_campaign || undefined,
    utm_term: utm_term || undefined,
    utm_content: utm_content || undefined,
    landing_url: typeof window !== "undefined" ? window.location.href : undefined,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    captured_at: new Date().toISOString(),
  };
}

/**
 * Persists captured UTM parameters in sessionStorage (and localStorage backup) for attribution.
 */
export function storeUtmParams(
  params: UtmParameters,
  storageKey: string = UTM_STORAGE_KEY,
): void {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(params);
  try {
    window.sessionStorage.setItem(storageKey, raw);
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(storageKey, raw);
  } catch {
    // ignore
  }
}

/**
 * Reads the latest stored UTM attribution parameters.
 */
export function getStoredUtmParams(
  storageKey: string = UTM_STORAGE_KEY,
): UtmParameters | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.sessionStorage.getItem(storageKey) ??
      window.localStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw) as UtmParameters;
  } catch {
    return null;
  }
}

/**
 * Captures UTM parameters from window.location if present and saves them.
 */
export function captureUtmFromCurrentUrl(
  storageKey: string = UTM_STORAGE_KEY,
): UtmParameters | null {
  if (typeof window === "undefined") return null;
  const parsed = parseUtmParams();
  if (parsed) {
    storeUtmParams(parsed, storageKey);
    return parsed;
  }
  return getStoredUtmParams(storageKey);
}

/**
 * Clear stored attribution parameters.
 */
export function clearStoredUtmParams(
  storageKey: string = UTM_STORAGE_KEY,
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(storageKey);
    window.localStorage.removeItem(storageKey);
  } catch {
    // ignore
  }
}
