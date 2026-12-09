import geoip from "geoip-lite";

export type IpLocation = {
  city: string | null;
  country: string | null;
};

const LOOPBACK_IPS = new Set([
  "127.0.0.1",
  "::1",
  "::ffff:127.0.0.1",
  "localhost",
]);

function isLoopbackIp(ip: string): boolean {
  const value = ip.trim().toLowerCase();
  if (LOOPBACK_IPS.has(value)) return true;
  if (value.startsWith("::ffff:127.")) return true;
  if (value.startsWith("10.")) return true;
  if (value.startsWith("192.168.")) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(value)) return true;
  return false;
}

/** Resolve city/country from a public IP using the local GeoIP database. */
export function lookupIpLocation(ipAddress: string | null | undefined): IpLocation {
  const ip = ipAddress?.trim();
  if (!ip || isLoopbackIp(ip)) {
    return { city: null, country: null };
  }

  try {
    const result = geoip.lookup(ip);
    if (!result) {
      return { city: null, country: null };
    }

    const city = result.city?.trim() || null;
    const country = formatCountryName(result.country);
    return { city, country };
  } catch {
    return { city: null, country: null };
  }
}

/** ISO 3166-1 alpha-2 code → display name when available. */
function formatCountryName(code: string | null | undefined): string | null {
  const raw = code?.trim().toUpperCase();
  if (!raw) return null;

  try {
    const display = new Intl.DisplayNames(["en"], { type: "region" }).of(raw);
    return display ?? raw;
  } catch {
    return raw;
  }
}

function formatCityCountry(city: string | null, country: string | null): string | null {
  const parts = [city?.trim(), country?.trim()].filter(Boolean) as string[];
  if (parts.length === 0) return null;
  return parts.join(", ");
}

/**
 * Display label for admin UI: `127.0.0.1 — Ahmedabad, India`
 * Loopback addresses show a friendly local label instead of a fake GeoIP result.
 */
export function formatIpWithLocation(
  ipAddress: string | null | undefined,
  city: string | null | undefined,
  country: string | null | undefined,
): string {
  const ip = ipAddress?.trim();
  if (!ip) return "—";

  if (isLoopbackIp(ip)) {
    const localLabel =
      process.env.FORM_IP_LOCALHOST_LOCATION?.trim() || "Local development";
    return `${ip} — ${localLabel}`;
  }

  const location = formatCityCountry(city ?? null, country ?? null);
  if (location) {
    return `${ip} — ${location}`;
  }

  return ip;
}

/** Fields to persist on FormSubmission from a client IP. */
export function resolveSubmissionIpFields(ipAddress: string | null | undefined): {
  ipAddress: string | null;
  ipCity: string | null;
  ipCountry: string | null;
} {
  const ip = ipAddress?.trim() || null;
  if (!ip) {
    return { ipAddress: null, ipCity: null, ipCountry: null };
  }

  const { city, country } = lookupIpLocation(ip);
  return {
    ipAddress: ip,
    ipCity: city,
    ipCountry: country,
  };
}
