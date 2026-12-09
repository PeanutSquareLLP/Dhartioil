import { prisma, Role } from "@repo/db";

type AlertPayload = {
  subject: string;
  textBody: string;
};

/**
 * Resolve alert recipients: ADMIN_ALERT_EMAIL (comma-separated) or all ADMIN users.
 */
async function resolveAdminEmails(): Promise<string[]> {
  const raw = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (raw) {
    return raw
      .split(/[,;\s]+/)
      .map((e) => e.trim())
      .filter(Boolean);
  }
  const admins = await prisma.user.findMany({
    where: { role: Role.ADMIN },
    select: { email: true },
  });
  return admins.map((u) => u.email).filter(Boolean);
}

/**
 * Send via Resend HTTP API. No-op if RESEND_API_KEY or RESEND_FROM is missing (logs warning).
 */
export async function sendAdminAlertEmail(payload: AlertPayload): Promise<{ sent: boolean; skipped?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!apiKey || !from) {
    console.warn("[admin-alert-email] RESEND_API_KEY or RESEND_FROM unset; skipping send");
    return { sent: false, skipped: "missing_resend_env" };
  }
  const to = await resolveAdminEmails();
  if (to.length === 0) {
    console.warn("[admin-alert-email] No admin recipients (set ADMIN_ALERT_EMAIL or seed an ADMIN user)");
    return { sent: false, skipped: "no_recipients" };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to,
      subject: payload.subject,
      text: payload.textBody,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[admin-alert-email] Resend error", res.status, errText.slice(0, 500));
    return { sent: false, skipped: `resend_${res.status}` };
  }
  return { sent: true };
}
