import type { Prisma, PrismaClient, RecaptchaVersion } from "@repo/db";
import { prisma as defaultPrisma } from "@repo/db";

import { decryptSmtpPassword, encryptSmtpPassword } from "@/lib/smtp/crypto";

export const RECAPTCHA_SETTINGS_ID = "default";

export type RecaptchaSettingsPublic = {
  id: string;
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey: string | null;
  v3MinScore: number;
  hasSecretKey: boolean;
  updatedAt: Date;
};

export type RecaptchaPublicConfig = {
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey: string | null;
};

type RecaptchaSettingsRow = Prisma.RecaptchaSettingsGetPayload<Record<string, never>>;

export type RecaptchaSettingsWithSecret = RecaptchaSettingsRow & { secretPlain: string | null };

export function toPublicRecaptchaSettings(row: RecaptchaSettingsRow): RecaptchaSettingsPublic {
  return {
    id: row.id,
    enabled: row.enabled,
    version: row.version,
    siteKey: row.siteKey,
    v3MinScore: row.v3MinScore,
    hasSecretKey: Boolean(row.secretKeyEncrypted?.length),
    updatedAt: row.updatedAt,
  };
}

export function toPublicConfig(row: RecaptchaSettingsRow | null): RecaptchaPublicConfig {
  if (!row || !row.enabled) {
    return { enabled: false, version: "V3", siteKey: null };
  }
  return {
    enabled: true,
    version: row.version,
    siteKey: row.siteKey,
  };
}

export async function getRecaptchaSettings(db: PrismaClient = defaultPrisma): Promise<RecaptchaSettingsPublic | null> {
  const row = await db.recaptchaSettings.findUnique({ where: { id: RECAPTCHA_SETTINGS_ID } });
  return row ? toPublicRecaptchaSettings(row) : null;
}

export async function getRecaptchaSettingsWithSecret(
  db: PrismaClient = defaultPrisma,
): Promise<RecaptchaSettingsWithSecret | null> {
  const row = await db.recaptchaSettings.findUnique({ where: { id: RECAPTCHA_SETTINGS_ID } });
  if (!row) return null;
  const secretPlain = row.secretKeyEncrypted ? decryptSmtpPassword(row.secretKeyEncrypted) : null;
  return { ...row, secretPlain };
}

export async function getRecaptchaPublicConfig(db: PrismaClient = defaultPrisma): Promise<RecaptchaPublicConfig> {
  const row = await db.recaptchaSettings.findUnique({ where: { id: RECAPTCHA_SETTINGS_ID } });
  return toPublicConfig(row);
}

export type UpsertRecaptchaSettingsInput = {
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey?: string | null;
  secretKey?: string;
  v3MinScore: number;
};

export async function upsertRecaptchaSettings(
  input: UpsertRecaptchaSettingsInput,
  db: PrismaClient = defaultPrisma,
): Promise<RecaptchaSettingsPublic> {
  const existing = await db.recaptchaSettings.findUnique({ where: { id: RECAPTCHA_SETTINGS_ID } });

  let secretKeyEncrypted = existing?.secretKeyEncrypted ?? null;
  if (input.secretKey?.trim()) {
    secretKeyEncrypted = encryptSmtpPassword(input.secretKey.trim());
  }

  const data = {
    enabled: input.enabled,
    version: input.version,
    siteKey: input.siteKey?.trim() || null,
    secretKeyEncrypted,
    v3MinScore: input.v3MinScore,
  };

  const row = await db.recaptchaSettings.upsert({
    where: { id: RECAPTCHA_SETTINGS_ID },
    create: { id: RECAPTCHA_SETTINGS_ID, ...data },
    update: data,
  });

  return toPublicRecaptchaSettings(row);
}

export function isRecaptchaConfigured(row: RecaptchaSettingsWithSecret | null): boolean {
  return Boolean(row?.enabled && row.siteKey?.trim() && row.secretPlain?.trim());
}
