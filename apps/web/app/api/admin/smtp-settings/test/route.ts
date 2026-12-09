import { NextResponse } from "next/server";
import { z } from "zod";

import { smtpTestEmail } from "@/lib/forms/email-templates";
import { requirePermission } from "@/lib/rbac";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";

export const runtime = "nodejs";

const bodySchema = z.object({
  to: z.string().trim().email(),
});

export async function POST(req: Request) {
  try {
    await requirePermission("smtp", "update");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid recipient email is required" }, { status: 400 });
  }

  const settings = await getSmtpSettingsWithPassword();
  if (!isSmtpConfigured(settings)) {
    return NextResponse.json({ error: "SMTP is not fully configured" }, { status: 400 });
  }

  const template = smtpTestEmail();
  try {
    await sendMailViaSmtp({
      to: parsed.data.to,
      subject: template.subject,
      text: template.text,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send test email";
    console.error("[smtp-test]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
