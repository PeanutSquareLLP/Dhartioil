import { ACTIVE_THEME_ID, type ThemeId } from "./active";
import type { SiteTheme } from "./types";
import { dhartiTheme } from "./dharti/theme";

const THEMES: Record<ThemeId, SiteTheme> = { dharti: dhartiTheme };

export const activeTheme: SiteTheme = THEMES[ACTIVE_THEME_ID];

export function getActiveTheme(): SiteTheme {
  return activeTheme;
}
