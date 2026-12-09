import type { Prisma, PrismaClient, SmtpEncryption } from "@repo/db";
import { prisma as defaultPrisma } from "@repo/db";

import { decryptSmtpPassword, encryptSmtpPassword } from "./crypto";

export const SMTP_SETTINGS_ID = "default";

export type SmtpSettingsPublic = {
  id: string;
  host: string;
  port: number;
  username: string;
  encryption: SmtpEncryption;
  fromEmail: string;
  fromName: string;
  notificationEmail: string | null;
  hasPassword: boolean;
  updatedAt: Date;
};

type SmtpSettingsRow = Prisma.SmtpSettingsGetPayload<Record<string, never>>;

export type SmtpSettingsWithPassword = SmtpSettingsRow & { passwordPlain: string };

export function toPublicSmtpSettings(row: SmtpSettingsRow): SmtpSettingsPublic {
  return {
    id: row.id,
    host: row.host,
    port: row.port,
    username: row.username,
    encryption: row.encryption,
    fromEmail: row.fromEmail,
    fromName: row.fromName,
    notificationEmail: row.notificationEmail,
    hasPassword: Boolean(row.passwordEncrypted?.length),
    updatedAt: row.updatedAt,
  };
}

export async function getSmtpSettings(db: PrismaClient = defaultPrisma): Promise<SmtpSettingsPublic | null> {
  const row = await db.smtpSettings.findUnique({ where: { id: SMTP_SETTINGS_ID } });
  return row ? toPublicSmtpSettings(row) : null;
}

export async function getSmtpSettingsWithPassword(
  db: PrismaClient = defaultPrisma,
): Promise<SmtpSettingsWithPassword | null> {
  const row = await db.smtpSettings.findUnique({ where: { id: SMTP_SETTINGS_ID } });
  if (!row) return null;
  return {
    ...row,
    passwordPlain: decryptSmtpPassword(row.passwordEncrypted),
  };
}

export type UpsertSmtpSettingsInput = {
  host: string;
  port: number;
  username: string;
  encryption: SmtpEncryption;
  fromEmail: string;
  fromName: string;
  notificationEmail?: string | null;
  password?: string;
};

export async function upsertSmtpSettings(
  input: UpsertSmtpSettingsInput,
  db: PrismaClient = defaultPrisma,
): Promise<SmtpSettingsPublic> {
  const existing = await db.smtpSettings.findUnique({ where: { id: SMTP_SETTINGS_ID } });

  let passwordEncrypted = existing?.passwordEncrypted ?? "";
  if (input.password?.trim()) {
    passwordEncrypted = encryptSmtpPassword(input.password.trim());
  } else if (!existing) {
    throw new Error("SMTP password is required on first save");
  }

  const data = {
    host: input.host.trim(),
    port: input.port,
    username: input.username.trim(),
    passwordEncrypted,
    encryption: input.encryption,
    fromEmail: input.fromEmail.trim(),
    fromName: input.fromName.trim(),
    notificationEmail: input.notificationEmail?.trim() || null,
  };

  const row = await db.smtpSettings.upsert({
    where: { id: SMTP_SETTINGS_ID },
    create: { id: SMTP_SETTINGS_ID, ...data },
    update: data,
  });

  return toPublicSmtpSettings(row);
}

export function isSmtpConfigured(row: SmtpSettingsWithPassword | null): boolean {
  return Boolean(row?.host && row.port && row.username && row.passwordPlain && row.fromEmail);
}
