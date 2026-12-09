import { getSiteName } from "@/lib/site-identity";
import type { SmtpSettingsWithPassword } from "./settings";

export type ResolvedMailFrom = {
  /** Display From header, e.g. `"PeanutSquare" <noreply@example.com>` */
  from: string;
  /** SMTP envelope / MAIL FROM — must match relay auth domain for external delivery */
  envelopeFrom: string;
};

function emailDomain(value: string): string | null {
  const at = value.lastIndexOf("@");
  if (at < 0) return null;
  return value.slice(at + 1).trim().toLowerCase() || null;
}

/**
 * Align envelope sender with the authenticated SMTP account when From domain differs.
 * Many relays accept mail to internal addresses but reject Gmail/Outlook without this.
 */
export function resolveMailFrom(settings: SmtpSettingsWithPassword): ResolvedMailFrom {
  const fromEmail = settings.fromEmail.trim();
  // MAIL_FROM_NAME (server env) overrides the admin SMTP "From name" so a DB copied from another site
  // cannot send SAS mail under another brand. Otherwise the admin setting, then the site name.
  const fromName = process.env.MAIL_FROM_NAME?.trim() || settings.fromName.trim() || getSiteName();
  const username = settings.username.trim();

  let envelopeFrom = fromEmail;
  if (username.includes("@")) {
    const userDomain = emailDomain(username);
    const fromDomain = emailDomain(fromEmail);
    if (userDomain && fromDomain && userDomain !== fromDomain) {
      envelopeFrom = username;
    }
  }

  return {
    from: `"${fromName}" <${fromEmail}>`,
    envelopeFrom,
  };
}

export function normalizeRecipientEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeRecipientList(to: string | string[]): string[] {
  const list = Array.isArray(to) ? to : [to];
  return list.map(normalizeRecipientEmail).filter(Boolean);
}
