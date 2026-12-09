"use server";

import { revalidatePath } from "next/cache";
import { SmtpEncryption } from "@repo/db";
import { z } from "zod";

import { requirePermission } from "@/lib/rbac";
import { hasEncryptionKey } from "@/lib/smtp/crypto";
import { upsertSmtpSettings } from "@/lib/smtp/settings";

const saveSchema = z.object({
  host: z.string().trim().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1),
  encryption: z.nativeEnum(SmtpEncryption),
  fromEmail: z.string().trim().email(),
  fromName: z.string().trim().min(1),
  notificationEmail: z.union([z.string().trim().email(), z.literal("")]).optional(),
  password: z.string().optional(),
});

export async function saveSmtpSettingsAction(formData: FormData): Promise<void> {
  await requirePermission("smtp", "update");

  if (!hasEncryptionKey()) {
    throw new Error("SETTINGS_ENCRYPTION_KEY is not configured on the server");
  }

  const raw = {
    host: formData.get("host"),
    port: formData.get("port"),
    username: formData.get("username"),
    encryption: formData.get("encryption"),
    fromEmail: formData.get("fromEmail"),
    fromName: formData.get("fromName"),
    notificationEmail: formData.get("notificationEmail"),
    password: formData.get("password")?.toString() ?? "",
  };

  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("Invalid SMTP settings");
  }

  const { password, notificationEmail, ...rest } = parsed.data;
  const passwordTrimmed = password?.trim() ?? "";

  try {
    await upsertSmtpSettings({
      ...rest,
      notificationEmail: notificationEmail || null,
      password: passwordTrimmed ? passwordTrimmed : undefined,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes("password is required")) {
      throw new Error("SMTP password is required on first save. Enter your SMTP password and try again.");
    }
    throw err;
  }

  revalidatePath("/admin/smtp-settings");
}
