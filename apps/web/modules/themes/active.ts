/**
 * Which site theme this build serves.
 */
export const THEME_IDS = ["dharti"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

/** Default for this repo (`dharti` serves Dharti Industries — House of Bhumi). */
export const DEFAULT_THEME_ID: ThemeId = "dharti";

export function isThemeId(value: string): value is ThemeId {
  return (THEME_IDS as readonly string[]).includes(value);
}

export function resolveThemeId(raw: string | undefined): ThemeId {
  const value = raw?.trim();
  if (!value) return DEFAULT_THEME_ID;
  if (!isThemeId(value)) {
    throw new Error(
      `Unknown SITE_THEME "${value}". Known themes: ${THEME_IDS.join(", ")}.`,
    );
  }
  return value;
}

export const ACTIVE_THEME_ID: ThemeId = resolveThemeId(process.env.SITE_THEME);
