import { RecaptchaVersion } from "@repo/db";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requirePermission } from "@/lib/rbac";
import { hasEncryptionKey } from "@/lib/smtp/crypto";
import { getRecaptchaSettings, upsertRecaptchaSettings } from "@/lib/recaptcha/settings";

export const runtime = "nodejs";

const patchSchema = z.object({
  enabled: z.boolean(),
  version: z.nativeEnum(RecaptchaVersion),
  siteKey: z.string().nullable().optional(),
  secretKey: z.string().optional(),
  v3MinScore: z.number().min(0).max(1),
});

export async function GET() {
  try {
    await requirePermission("recaptcha", "view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getRecaptchaSettings();
  return NextResponse.json({ settings, encryptionKeyConfigured: hasEncryptionKey() });
}

export async function PATCH(req: Request) {
  try {
    await requirePermission("recaptcha", "update");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasEncryptionKey()) {
    return NextResponse.json({ error: "SETTINGS_ENCRYPTION_KEY is not configured" }, { status: 503 });
  }

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { secretKey, ...rest } = parsed.data;
  const settings = await upsertRecaptchaSettings({
    ...rest,
    secretKey: secretKey?.trim() ? secretKey : undefined,
  });

  return NextResponse.json({ settings });
}
