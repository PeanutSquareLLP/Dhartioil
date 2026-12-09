import { ACTIVE_THEME_ID, type ThemeId } from "./active";
import type { ThemeBrand } from "./types";
import { dhartiBrand } from "./dharti/brand";

const BRAND: Record<ThemeId, ThemeBrand> = { dharti: dhartiBrand };

export const siteBrand: ThemeBrand = BRAND[ACTIVE_THEME_ID];
