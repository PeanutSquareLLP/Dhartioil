import type { ZernioSettings } from "./types";

export const DEFAULT_ZERNIO_SETTINGS: ZernioSettings = {
  enabled: false,
  timezone: "Asia/Kolkata",
  profileName: "Website CMS",
  requireApproval: true,
};

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function parseZernioSettings(raw: Record<string, unknown> | null | undefined): ZernioSettings {
  const r = raw ?? {};
  const tz = typeof r.timezone === "string" && r.timezone.trim() ? r.timezone.trim() : DEFAULT_ZERNIO_SETTINGS.timezone;
  const name = typeof r.profileName === "string" && r.profileName.trim() ? r.profileName.trim().slice(0, 80) : DEFAULT_ZERNIO_SETTINGS.profileName;
  const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : v === "on" || v === "true" ? true : v === "false" ? false : d);
  return {
    enabled: bool(r.enabled, DEFAULT_ZERNIO_SETTINGS.enabled),
    timezone: isValidTimezone(tz) ? tz : DEFAULT_ZERNIO_SETTINGS.timezone,
    profileName: name,
    requireApproval: bool(r.requireApproval, DEFAULT_ZERNIO_SETTINGS.requireApproval),
  };
}

/** Parse an HTML form post (checkboxes are absent when unticked). */
export function parseZernioForm(form: Record<string, unknown>): ZernioSettings {
  return parseZernioSettings({
    ...form,
    enabled: form.enabled === "on",
    requireApproval: form.requireApproval === "on",
  });
}
