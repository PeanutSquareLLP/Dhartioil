/**
 * Canonical Site Base URL resolver.
 * 
 * Unifies the various environment variables across the project in a single,
 * predictable priority order:
 * 1. NEXT_PUBLIC_SITE_URL (explicit public site origin)
 * 2. NEXT_PUBLIC_APP_URL  (standard app URL in .env.example)
 * 3. SITE_URL             (server-side fallback in .env.example)
 * 4. AUTH_URL             (NextAuth canonical URL)
 * 
 * Returns normalized URL without trailing slash, or empty string if none is defined.
 */
export function getSiteBaseUrl(): string {
  if (typeof process === "undefined") return "";
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    process.env.AUTH_URL ||
    "";
  return raw.trim().replace(/\/$/, "");
}

/**
 * Returns the hostname from the configured site base URL, if available.
 */
export function getSiteHost(): string | undefined {
  const base = getSiteBaseUrl();
  if (!base) return undefined;
  try {
    const url = base.startsWith("http") ? base : `https://${base}`;
    return new URL(url).hostname;
  } catch {
    return undefined;
  }
}

export const getSiteHostHint = getSiteHost;
export const siteHostHint = getSiteHost;
