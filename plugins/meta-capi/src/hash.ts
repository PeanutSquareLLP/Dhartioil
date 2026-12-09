import { createHash, randomUUID } from "crypto";

/**
 * Normalizes a string and computes SHA-256 hex digest per Meta Conversions API specifications.
 */
export function sha256Normalize(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

/**
 * Normalizes email: trim and lowercase before hashing.
 */
export function normalizeEmail(email: string): string {
  return sha256Normalize(email.trim().toLowerCase());
}

/**
 * Normalizes phone number: strips non-numeric characters before hashing.
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return sha256Normalize(digits);
}

/**
 * Parse a specific cookie value from a raw Cookie header.
 */
export function parseCookieValue(
  cookieHeader: string | null | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1)) || null;
}

/**
 * Generate a unique event_id for deduplication between client Pixel and server CAPI.
 */
export function createTrackingEventId(): string {
  return randomUUID();
}

/**
 * Standard cookie consent checker for marketing events.
 * Self-contained so plugin-meta-capi works standalone with zero external dependencies.
 */
export function hasMarketingConsentFromCookieHeader(
  cookieHeader: string | null | undefined,
  cookieName: string = "ps-cookie-consent",
): boolean {
  if (!cookieHeader) return false;
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${cookieName}=`));
  if (!match) return false;
  try {
    const value = decodeURIComponent(match.slice(cookieName.length + 1));
    const parsed = JSON.parse(value);
    return Boolean(parsed?.decided && parsed.marketing);
  } catch {
    return false;
  }
}
