import { prisma } from "@repo/db";
import geoip from "geoip-lite";
import {
  DEFAULT_SECURITY_SETTINGS,
  parseSecuritySettings,
  type BlockLogEntry,
  type SecuritySettings,
} from "@peanutsquare/plugin-security/server";

/**
 * Glue between the security plugin and this CMS. Generic for every site:
 * settings and the blocked-request log live in the key/value `smm_settings`
 * table (present on all branches), so no migration is needed.
 */
const SETTINGS_KEY = "plugin.security.settings";
const LOG_KEY = "plugin.security.log";
const CACHE_MS = 15_000;
const FLUSH_MS = 10_000;

let cached: { at: number; value: SecuritySettings } | null = null;

export function isSecurityKillSwitchOn(): boolean {
  return process.env.SECURITY_PLUGIN_DISABLED === "1";
}

export async function loadSecuritySettings(): Promise<SecuritySettings> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_SECURITY_SETTINGS;
    return parseSecuritySettings(JSON.parse(row.value) as Record<string, unknown>);
  } catch {
    return DEFAULT_SECURITY_SETTINGS;
  }
}

/** Cached read for the request path. Fails open (plugin off) if the DB is unreachable. */
export async function getSecuritySettingsCached(): Promise<SecuritySettings> {
  if (isSecurityKillSwitchOn()) return DEFAULT_SECURITY_SETTINGS;
  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.value;
  const value = await loadSecuritySettings();
  cached = { at: now, value };
  return value;
}

export async function saveSecuritySettings(settings: SecuritySettings) {
  const value = JSON.stringify(settings);
  await prisma.smmSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value },
    update: { value },
  });
  cached = null;
}

export function lookupCountryCode(ip: string | null): string | null {
  if (!ip) return null;
  try {
    return geoip.lookup(ip)?.country?.toUpperCase() || null;
  } catch {
    return null;
  }
}

let pending: BlockLogEntry[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function recordBlockedRequest(entry: BlockLogEntry, retention: number) {
  pending.push(entry);
  if (pending.length > 1000) pending = pending.slice(-1000);
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushBlockLog(retention);
  }, FLUSH_MS);
}

async function flushBlockLog(retention: number) {
  const batch = pending;
  pending = [];
  if (!batch.length) return;
  try {
    const existing = await readBlockLog();
    const merged = [...batch.reverse(), ...existing].slice(0, retention);
    const value = JSON.stringify(merged);
    await prisma.smmSetting.upsert({
      where: { key: LOG_KEY },
      create: { key: LOG_KEY, value },
      update: { value },
    });
  } catch (err) {
    console.error("[security] could not write block log", err);
  }
}

/** Newest first. */
export async function readBlockLog(): Promise<BlockLogEntry[]> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: LOG_KEY } });
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value) as unknown;
    return Array.isArray(parsed) ? (parsed as BlockLogEntry[]) : [];
  } catch {
    return [];
  }
}

export async function clearBlockLog() {
  pending = [];
  await prisma.smmSetting.deleteMany({ where: { key: LOG_KEY } });
}
