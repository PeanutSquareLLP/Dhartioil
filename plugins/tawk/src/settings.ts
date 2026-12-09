import type { TawkSettings } from "./types";

export const DEFAULT_TAWK_SETTINGS: TawkSettings = {
  enabled: false,
  propertyId: "",
  widgetId: "",
};

/** Property IDs are 24-character hex strings (MongoDB ObjectIds). */
export const TAWK_PROPERTY_ID_PATTERN = /^[a-f0-9]{24}$/i;
/** Widget IDs are short letters/digits, or the literal "default". */
export const TAWK_WIDGET_ID_PATTERN = /^[a-z0-9]{1,40}$/i;

export function isValidTawkPropertyId(value: string): boolean {
  return TAWK_PROPERTY_ID_PATTERN.test(value);
}

export function isValidTawkWidgetId(value: string): boolean {
  return TAWK_WIDGET_ID_PATTERN.test(value);
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === "boolean" ? v : v === "on" || v === "true" ? true : v === "false" ? false : fallback;

/**
 * Accepts either the bare IDs or a full Direct Chat Link / embed URL pasted into the property field
 * (https://tawk.to/chat/<propertyId>/<widgetId> or https://embed.tawk.to/<propertyId>/<widgetId>).
 */
export function extractTawkIds(input: string): { propertyId: string; widgetId: string } | null {
  const m = input.trim().match(/tawk\.to\/(?:chat\/)?([a-f0-9]{24})\/([a-z0-9]{1,40})/i);
  return m?.[1] && m[2] ? { propertyId: m[1], widgetId: m[2] } : null;
}

/** Normalises stored or posted settings. Invalid IDs are dropped (empty), never passed to the widget. */
export function parseTawkSettings(raw: Record<string, unknown> | null | undefined): TawkSettings {
  const r = raw ?? {};
  let propertyId = str(r.propertyId, 300);
  let widgetId = str(r.widgetId, 300);
  const fromLink = extractTawkIds(propertyId) ?? extractTawkIds(widgetId);
  if (fromLink) {
    propertyId = fromLink.propertyId;
    widgetId = fromLink.widgetId;
  }
  return {
    enabled: bool(r.enabled, DEFAULT_TAWK_SETTINGS.enabled),
    propertyId: isValidTawkPropertyId(propertyId) ? propertyId.toLowerCase() : "",
    widgetId: isValidTawkWidgetId(widgetId) ? widgetId : "",
  };
}

/** Parses an HTML form post (an unticked checkbox is absent from the form). */
export function parseTawkForm(form: Record<string, unknown>): TawkSettings {
  return parseTawkSettings({ ...form, enabled: form.enabled === "on" });
}

/** True when the widget should load: switched on and both IDs are valid. */
export function isTawkActive(settings: TawkSettings): boolean {
  return settings.enabled && isValidTawkPropertyId(settings.propertyId) && isValidTawkWidgetId(settings.widgetId);
}
