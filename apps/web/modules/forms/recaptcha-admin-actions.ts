"use server";

import { revalidatePath } from "next/cache";
import { RecaptchaVersion } from "@repo/db";
import { z } from "zod";

import { requirePermission } from "@/lib/rbac";
import { hasEncryptionKey } from "@/lib/smtp/crypto";
import { upsertRecaptchaSettings } from "@/lib/recaptcha/settings";

const saveSchema = z.object({
  enabled: z.coerce.boolean(),
  version: z.nativeEnum(RecaptchaVersion),
  siteKey: z.string().optional(),
  secretKey: z.string().optional(),
  v3MinScore: z.coerce.number().min(0).max(1),
});

export async function saveRecaptchaSettingsAction(formData: FormData): Promise<void> {
  await requirePermission("recaptcha", "update");

  if (!hasEncryptionKey()) {
    throw new Error("SETTINGS_ENCRYPTION_KEY is not configured on the server");
  }

  const raw = {
    enabled: formData.get("enabled") === "on" || formData.get("enabled") === "true",
    version: formData.get("version"),
    siteKey: formData.get("siteKey")?.toString() ?? "",
    secretKey: formData.get("secretKey")?.toString() ?? "",
    v3MinScore: formData.get("v3MinScore"),
  };

  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("Invalid reCAPTCHA settings");
  }

  const { secretKey, siteKey, ...rest } = parsed.data;

  await upsertRecaptchaSettings({
    ...rest,
    siteKey: siteKey?.trim() || null,
    secretKey: secretKey?.trim() ? secretKey : undefined,
  });

  revalidatePath("/admin/recaptcha-settings");
}
