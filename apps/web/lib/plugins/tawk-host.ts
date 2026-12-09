import { unstable_cache } from "next/cache";
import { prisma } from "@repo/db";
import { DEFAULT_TAWK_SETTINGS, parseTawkSettings, type TawkSettings } from "@peanutsquare/plugin-tawk";

/**
 * Glue between the tawk plugin and this CMS. Settings live in `smm_settings` under
 * `plugin.tawk.settings` as JSON (see TawkSettings). The IDs are public (they appear in the
 * page's script URL), so they are stored unencrypted.
 */
const SETTINGS_KEY = "plugin.tawk.settings";
export const TAWK_CACHE_TAG = "plugin-tawk";

async function readTawkSettings(): Promise<TawkSettings> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_TAWK_SETTINGS;
    return parseTawkSettings(JSON.parse(row.value) as Record<string, unknown>);
  } catch (error) {
    console.error("[tawk] could not load settings; chat stays off", error);
    return DEFAULT_TAWK_SETTINGS;
  }
}

/** Fresh read for the admin page. */
export const loadTawkSettings = readTawkSettings;

/** Cached read for public pages (one DB query per 5 minutes; saving in admin clears it). */
export const loadTawkSettingsCached = unstable_cache(readTawkSettings, ["plugin-tawk-settings"], {
  tags: [TAWK_CACHE_TAG],
  revalidate: 300,
});

export async function saveTawkSettings(settings: TawkSettings): Promise<void> {
  const value = JSON.stringify(settings);
  await prisma.smmSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } });
}
