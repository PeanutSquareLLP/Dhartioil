import { prisma } from "@repo/db";

import { sendUserConfirmationMail } from "./confirmation-email-send.server";
import { adminNotificationEmail } from "./email-templates";
import { resolveSubmissionIpFields } from "./ip-location";
import { contactFormSchema, CONTACT_FORM_SUBJECT, type ContactFormInput } from "./contact-schema";
import { resolveNotificationRecipients } from "./resolve-notification-recipients";
import { isHoneypotTriggered, isRateLimited } from "./spam-guard";
import { getRecaptchaSettingsWithSecret, isRecaptchaConfigured } from "@/lib/recaptcha/settings";
import { verifyRecaptchaToken } from "@/lib/recaptcha/verify";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";
import {
  trackLeadSubmission,
  type LeadTrackingContext,
} from "@/lib/tracking/lead-tracking.server";

export type SubmitContactResult =
  | { ok: true; eventId: string; emailWarnings?: string[] }
  | {
      ok: false;
      code: "validation" | "honeypot" | "rate_limit" | "recaptcha" | "server";
      message: string;
      details?: unknown;
    };

export async function submitContact(
  body: unknown,
  ipAddress: string | null,
  options?: { tracking?: LeadTrackingContext },
): Promise<SubmitContactResult> {
  const parsed = contactFormSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Invalid form data",
      details: parsed.error.flatten(),
    };
  }

  const data: ContactFormInput = parsed.data;

  if (isHoneypotTriggered(data.website)) {
    return { ok: false, code: "honeypot", message: "Invalid submission" };
  }

  try {
    if (await isRateLimited(ipAddress, prisma)) {
      return {
        ok: false,
        code: "rate_limit",
        message: "Too many submissions from your network. Please wait a minute and try again.",
      };
    }
  } catch (err) {
    console.error("[submit-contact] Rate limit check failed", err);
  }

  const recaptcha = await getRecaptchaSettingsWithSecret();
  if (isRecaptchaConfigured(recaptcha)) {
    const token = data.recaptchaToken?.trim();
    if (!token) {
      return {
        ok: false,
        code: "recaptcha",
        message: "Security verification failed. Please try again.",
      };
    }
    const verified = await verifyRecaptchaToken({ token, remoteIp: ipAddress });
    if (!verified.ok) {
      return {
        ok: false,
        code: "recaptcha",
        message: "Security verification failed. Please try again.",
      };
    }
  }

  const ipFields = resolveSubmissionIpFields(ipAddress);

  let submission;
  try {
    submission = await prisma.formSubmission.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject: CONTACT_FORM_SUBJECT,
        message: data.message,
        ...ipFields,
        source: "contact",
      },
    });
  } catch (err) {
    console.error("[submit-contact] Database save failed", err);
    return {
      ok: false,
      code: "server",
      message: "Unable to save your message. Please try again in a moment.",
    };
  }

  const eventId = await trackLeadSubmission({
    eventNames: ["Lead", "Contact"],
    formType: "contact",
    email: submission.email,
    phone: submission.phone,
    tracking: { ...options?.tracking, clientIp: options?.tracking?.clientIp ?? ipAddress },
  });

  const emailWarnings: string[] = [];
  const smtp = await getSmtpSettingsWithPassword();

  if (!isSmtpConfigured(smtp)) {
    console.warn("[submit-contact] SMTP not configured; submission saved without email");
    return { ok: true, eventId, emailWarnings: ["smtp_not_configured"] };
  }

  const submissionPayload = {
    name: submission.name,
    email: submission.email,
    phone: submission.phone,
    subject: submission.subject,
    message: submission.message,
    companyName: submission.companyName,
    createdAt: submission.createdAt,
  };

  try {
    const adminEmail = adminNotificationEmail(submissionPayload);
    const recipients = await resolveNotificationRecipients(smtp?.notificationEmail);
    if (recipients.length === 0) {
      emailWarnings.push("no_admin_recipients");
    } else {
      await sendMailViaSmtp({
        to: recipients,
        subject: adminEmail.subject,
        text: adminEmail.text,
        replyTo: submission.email,
      });
    }
  } catch (err) {
    console.error("[submit-contact] Admin notification failed", err);
    emailWarnings.push("admin_email_failed");
  }

  try {
    await sendUserConfirmationMail(
      {
        name: submission.name,
        email: submission.email,
        phone: submission.phone,
        subject: submission.subject,
        message: submission.message,
        companyName: submission.companyName,
      },
      "[submit-contact]",
    );
  } catch (err) {
    console.error("[submit-contact] Auto-reply failed", err);
    emailWarnings.push("auto_reply_failed");
  }

  return { ok: true, eventId, emailWarnings: emailWarnings.length ? emailWarnings : undefined };
}
