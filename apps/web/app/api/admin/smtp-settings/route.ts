import { SmtpEncryption } from "@repo/db";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requirePermission } from "@/lib/rbac";
import { hasEncryptionKey } from "@/lib/smtp/crypto";
import { getSmtpSettings, upsertSmtpSettings } from "@/lib/smtp/settings";

export const runtime = "nodejs";

const patchSchema = z.object({
  host: z.string().trim().min(1),
  port: z.number().int().min(1).max(65535),
  username: z.string().trim().min(1),
  encryption: z.nativeEnum(SmtpEncryption),
  fromEmail: z.string().trim().email(),
  fromName: z.string().trim().min(1),
  notificationEmail: z.string().trim().email().nullable().optional(),
  password: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("smtp", "view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSmtpSettings();
  return NextResponse.json({ settings, encryptionKeyConfigured: hasEncryptionKey() });
}

export async function PATCH(req: Request) {
  try {
    await requirePermission("smtp", "update");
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

  const { password, ...rest } = parsed.data;
  const settings = await upsertSmtpSettings({
    ...rest,
    password: password?.trim() ? password : undefined,
  });

  return NextResponse.json({ settings });
}
