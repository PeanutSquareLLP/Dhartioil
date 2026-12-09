import { prisma } from "@repo/db";
import { verifyFormRecaptcha } from "@/lib/forms/verify-form-recaptcha";

import { sendUserConfirmationMail } from "./confirmation-email-send.server";
import { adminNotificationEmail } from "./email-templates";
import { resolveSubmissionIpFields } from "./ip-location";
import { consultationFormSchema, type ConsultationFormInput } from "./consultation-schema";
import { resolveNotificationRecipients } from "./resolve-notification-recipients";
import { isHoneypotTriggered, isRateLimited } from "./spam-guard";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";
import {
  trackLeadSubmission,
  type LeadTrackingContext,
} from "@/lib/tracking/lead-tracking.server";

export type SubmitConsultationResult =
  | { ok: true; eventId: string; emailWarnings?: string[] }
  | {
      ok: false;
      code: "validation" | "honeypot" | "rate_limit" | "recaptcha" | "server";
      message: string;
      details?: unknown;
    };

const ALLOWED_SUBMISSION_SOURCES = new Set(["hero-consultation", "contact-section"]);
/** Landing-page tag, e.g. "page:/industries/ceramic-tiles-crm" or "page:/crm-software-morbi". */
const PAGE_SOURCE_RE = /^page:\/[a-z0-9][a-z0-9/-]{0,100}$/;

export async function submitConsultation(
  body: unknown,
  ipAddress: string | null,
  options?: { source?: string; tracking?: LeadTrackingContext },
): Promise<SubmitConsultationResult> {
  const parsed = consultationFormSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Invalid form data",
      details: parsed.error.flatten(),
    };
  }

  const data: ConsultationFormInput = parsed.data;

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
    console.error("[submit-consultation] Rate limit check failed", err);
  }

  if (!(await verifyFormRecaptcha(data.recaptchaToken, ipAddress))) {
    return {
      ok: false,
      code: "recaptcha",
      message: "Security verification failed. Please try again.",
    };
  }

  const companyName = data.companyName.trim();
  const ipFields = resolveSubmissionIpFields(ipAddress);

  let submission;
  try {
    submission = await prisma.formSubmission.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject: data.subject,
        message: data.message,
        companyName,
        ...ipFields,
        source:
          options?.source && (ALLOWED_SUBMISSION_SOURCES.has(options.source) || PAGE_SOURCE_RE.test(options.source))
            ? options.source
            : "hero-consultation",
      },
    });
  } catch (err) {
    console.error("[submit-consultation] Database save failed", err);
    return {
      ok: false,
      code: "server",
      message: "Unable to save your request. Please try again in a moment.",
    };
  }

  const eventId = await trackLeadSubmission({
    eventNames: ["Lead", "Schedule"],
    formType: "consultation",
    email: submission.email,
    phone: submission.phone,
    tracking: { ...options?.tracking, clientIp: options?.tracking?.clientIp ?? ipAddress },
  });

  const emailWarnings: string[] = [];
  const smtp = await getSmtpSettingsWithPassword();

  if (!isSmtpConfigured(smtp)) {
    console.warn("[submit-consultation] SMTP not configured; submission saved without email");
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
    console.error("[submit-consultation] Admin notification failed", err);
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
      "[submit-consultation]",
    );
  } catch (err) {
    console.error("[submit-consultation] Auto-reply failed", err);
    emailWarnings.push("auto_reply_failed");
  }

  return { ok: true, eventId, emailWarnings: emailWarnings.length ? emailWarnings : undefined };
}
