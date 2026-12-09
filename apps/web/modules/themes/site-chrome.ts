import { ACTIVE_THEME_ID, type ThemeId } from "./active";
import type { ThemeChrome } from "./types";
import { dhartiChrome } from "./dharti/chrome";

const CHROME: Record<ThemeId, ThemeChrome> = { dharti: dhartiChrome };

export const siteChrome: ThemeChrome = CHROME[ACTIVE_THEME_ID];

export const SiteHeader = siteChrome.Header;
export const SiteFooter = siteChrome.Footer;
export const MarketingChrome = siteChrome.MarketingChrome;
