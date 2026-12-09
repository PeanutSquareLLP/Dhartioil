import nodemailer from "nodemailer";
import type { SmtpEncryption } from "@repo/db";

import { normalizeRecipientList, resolveMailFrom } from "./mail-from";
import { getSmtpSettingsWithPassword, type SmtpSettingsWithPassword } from "./settings";

export type SendMailAttachment = {
  filename: string;
  path: string;
  cid: string;
};

export type SendMailOptions = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: SendMailAttachment[];
};

export type SendMailResult = {
  messageId?: string;
  accepted: string[];
  rejected: string[];
};

function secureFromEncryption(encryption: SmtpEncryption): boolean {
  return encryption === "SSL";
}

function buildTransport(settings: SmtpSettingsWithPassword) {
  const secure = secureFromEncryption(settings.encryption);
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure,
    requireTLS: settings.encryption === "TLS",
    auth: {
      user: settings.username,
      pass: settings.passwordPlain,
    },
    tls: settings.encryption === "NONE" ? { rejectUnauthorized: false } : undefined,
  });
}

/**
 * Sends email using SMTP settings stored in the database.
 * Throws if the server rejects any recipient (common for external Gmail/Outlook when misconfigured).
 */
export async function sendMailViaSmtp(options: SendMailOptions): Promise<SendMailResult> {
  const settings = await getSmtpSettingsWithPassword();
  if (!settings) {
    throw new Error("SMTP is not configured");
  }

  const to = normalizeRecipientList(options.to);
  if (to.length === 0) {
    throw new Error("No valid recipient email address");
  }

  const { from, envelopeFrom } = resolveMailFrom(settings);
  const transport = buildTransport(settings);

  const replyTo = options.replyTo?.trim() || undefined;

  const result = await transport.sendMail({
    from,
    sender: envelopeFrom,
    envelope: {
      from: envelopeFrom,
      to,
    },
    to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    replyTo,
    attachments: options.attachments?.map((a) => ({
      filename: a.filename,
      path: a.path,
      cid: a.cid,
    })),
  });

  const accepted = (result.accepted ?? []).map(String);
  const rejected = (result.rejected ?? []).map(String);

  if (rejected.length > 0) {
    throw new Error(`SMTP rejected recipients: ${rejected.join(", ")}`);
  }

  if (accepted.length === 0) {
    throw new Error("SMTP accepted no recipients");
  }

  return {
    messageId: result.messageId,
    accepted,
    rejected,
  };
}
