import { prisma } from "@repo/db";
import {
  createZernioClient,
  DEFAULT_ZERNIO_SETTINGS,
  parseZernioSettings,
  type ZernioClient,
  type ZernioSettings,
} from "@peanutsquare/plugin-zernio/server";
import { smmGetSetting, smmUpsertSetting } from "@/modules/smm/smm-settings-store";

/**
 * Glue between the Zernio plugin and this CMS. Settings live in `smm_settings`:
 * - `plugin.zernio.settings` JSON (enabled, timezone, profile name, approval rule)
 * - `plugin.zernio.api_key` encrypted with SMM_ENCRYPTION_KEY when that is set
 * `ZERNIO_API_KEY` in the environment still works as a fallback key.
 */
const SETTINGS_KEY = "plugin.zernio.settings";
const API_KEY_KEY = "plugin.zernio.api_key";

export async function loadZernioSettings(): Promise<ZernioSettings> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_ZERNIO_SETTINGS;
    return parseZernioSettings(JSON.parse(row.value) as Record<string, unknown>);
  } catch {
    return DEFAULT_ZERNIO_SETTINGS;
  }
}

export async function saveZernioSettings(settings: ZernioSettings) {
  const value = JSON.stringify(settings);
  await prisma.smmSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } });
}

async function storedApiKey(): Promise<string | null> {
  try {
    const v = await smmGetSetting(prisma, API_KEY_KEY);
    return v?.trim() || null;
  } catch {
    return null;
  }
}

export async function getZernioApiKeySource(): Promise<"settings" | "env" | null> {
  if (await storedApiKey()) return "settings";
  if (process.env.ZERNIO_API_KEY?.trim()) return "env";
  return null;
}

export async function saveZernioApiKey(key: string) {
  await smmUpsertSetting(prisma, API_KEY_KEY, key.trim());
}

export async function clearZernioApiKey() {
  await prisma.smmSetting.deleteMany({ where: { key: API_KEY_KEY } });
}

export class ZernioDisabledError extends Error {
  constructor(message = "The Zernio plugin is turned off. Turn it on in Plugins → Zernio social publishing.") {
    super(message);
    this.name = "ZernioDisabledError";
  }
}

/** Returns a client, or throws when the plugin is off or no key is configured. */
export async function getZernioClient(): Promise<ZernioClient> {
  const settings = await loadZernioSettings();
  if (!settings.enabled) throw new ZernioDisabledError();
  const key = (await storedApiKey()) ?? process.env.ZERNIO_API_KEY?.trim();
  if (!key) throw new ZernioDisabledError("No Zernio API key yet. Add it in Plugins → Zernio social publishing.");
  return createZernioClient(key);
}

/** Public origin for OAuth `redirect_url` (must match how admins open the CMS). */
export function getAppOrigin(): string {
  const u = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.AUTH_URL?.trim() || "http://127.0.0.1:3000";
  return u.replace(/\/$/, "");
}

export function zernioCallbackUrl(): string {
  return `${getAppOrigin()}/admin/accounts/zernio/callback`;
}
