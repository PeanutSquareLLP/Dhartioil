import { prisma, Role } from "@repo/db";

/**
 * Admin notification recipients: SMTP notificationEmail, then ADMIN_ALERT_EMAIL, then all ADMIN users.
 */
export async function resolveNotificationRecipients(notificationEmail?: string | null): Promise<string[]> {
  const fromSettings = notificationEmail?.trim();
  if (fromSettings) {
    return [fromSettings];
  }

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
