import type { GoogleJobsSettings } from "./types";

export const DEFAULT_GOOGLE_JOBS_SETTINGS: GoogleJobsSettings = {
  enabled: false,
  orgName: "",
  orgSameAs: "",
  orgLogo: "",
  streetAddress: "",
  addressLocality: "",
  addressRegion: "",
  postalCode: "",
  addressCountry: "IN",
  remoteCountries: ["IN"],
  defaultValidityDays: 60,
  indexingEnabled: false,
};

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bool = (v: unknown, d: boolean) =>
  typeof v === "boolean" ? v : v === "on" || v === "true" ? true : v === "false" ? false : d;

function countries(v: unknown, d: string[]): string[] {
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\s]+/) : null;
  if (!list) return d;
  const out = list
    .map((c) => (typeof c === "string" ? c.trim().toUpperCase() : ""))
    .filter((c) => /^[A-Z]{2}$/.test(c));
  return Array.from(new Set(out));
}

export function parseGoogleJobsSettings(raw: Record<string, unknown> | null | undefined): GoogleJobsSettings {
  const r = raw ?? {};
  const d = DEFAULT_GOOGLE_JOBS_SETTINGS;
  const days = Number(r.defaultValidityDays);
  const country = str(r.addressCountry, 2).toUpperCase();
  return {
    enabled: bool(r.enabled, d.enabled),
    orgName: str(r.orgName, 120),
    orgSameAs: str(r.orgSameAs, 500),
    orgLogo: str(r.orgLogo, 500),
    streetAddress: str(r.streetAddress, 200),
    addressLocality: str(r.addressLocality, 100),
    addressRegion: str(r.addressRegion, 100),
    postalCode: str(r.postalCode, 20),
    addressCountry: /^[A-Z]{2}$/.test(country) ? country : d.addressCountry,
    remoteCountries: countries(r.remoteCountries, d.remoteCountries),
    defaultValidityDays: Number.isFinite(days) && days >= 1 && days <= 365 ? Math.round(days) : d.defaultValidityDays,
    indexingEnabled: bool(r.indexingEnabled, d.indexingEnabled),
  };
}

/** Parse an HTML form post (checkboxes are absent when unticked). */
export function parseGoogleJobsForm(form: Record<string, unknown>): GoogleJobsSettings {
  return parseGoogleJobsSettings({
    ...form,
    enabled: form.enabled === "on",
    indexingEnabled: form.indexingEnabled === "on",
  });
}
