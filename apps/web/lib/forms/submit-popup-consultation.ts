import { prisma } from "@repo/db";
import { verifyFormRecaptcha } from "@/lib/forms/verify-form-recaptcha";

import { sendUserConfirmationMail } from "./confirmation-email-send.server";
import { adminPopupNotificationEmail } from "./email-templates";
import { formatPopupSelectionsMessage } from "./home-popup-config";
import { resolveSubmissionIpFields } from "./ip-location";
import {
  popupConsultationFormSchema,
  type PopupConsultationFormInput,
} from "./popup-consultation-schema";
import { resolveNotificationRecipients } from "./resolve-notification-recipients";
import { isHoneypotTriggered, isRateLimited } from "./spam-guard";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";
import {
  trackLeadSubmission,
  type LeadTrackingContext,
} from "@/lib/tracking/lead-tracking.server";

export type SubmitPopupConsultationResult =
  | { ok: true; eventId: string; emailWarnings?: string[] }
  | {
      ok: false;
      code: "validation" | "honeypot" | "rate_limit" | "recaptcha" | "server";
      message: string;
      details?: unknown;
    };

const POPUP_SUBJECT = "Home Popup Consultation";
const POPUP_SOURCE = "home-popup";

export async function submitPopupConsultation(
  body: unknown,
  ipAddress: string | null,
  options?: { tracking?: LeadTrackingContext },
): Promise<SubmitPopupConsultationResult> {
  const parsed = popupConsultationFormSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Invalid form data",
      details: parsed.error.flatten(),
    };
  }

  const data: PopupConsultationFormInput = parsed.data;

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
    console.error("[submit-popup-consultation] Rate limit check failed", err);
  }

  if (!(await verifyFormRecaptcha(data.recaptchaToken, ipAddress))) {
    return {
      ok: false,
      code: "recaptcha",
      message: "Security verification failed. Please try again.",
    };
  }

  const firstName = data.firstName.trim();
  const lastName = data.lastName.trim();
  const fullName = `${firstName} ${lastName}`.trim();
  const message = [
    formatPopupSelectionsMessage(data.selections),
    "",
    `Consent: ${data.consentAccepted ? "Yes" : "No"}`,
  ].join("\n");
  const ipFields = resolveSubmissionIpFields(ipAddress);

  let submission;
  try {
    submission = await prisma.formSubmission.create({
      data: {
        name: fullName,
        firstName,
        lastName,
        email: data.email,
        phone: data.phone,
        subject: POPUP_SUBJECT,
        message,
        companyName: null,
        consentAccepted: data.consentAccepted,
        metadata: { selections: data.selections },
        source: POPUP_SOURCE,
        ...ipFields,
      },
    });
  } catch (err) {
    console.error("[submit-popup-consultation] Database save failed", err);
    return {
      ok: false,
      code: "server",
      message: "Unable to save your request. Please try again in a moment.",
    };
  }

  const eventId = await trackLeadSubmission({
    eventNames: ["Lead"],
    formType: "popup",
    email: submission.email,
    phone: submission.phone,
    tracking: { ...options?.tracking, clientIp: options?.tracking?.clientIp ?? ipAddress },
  });

  const emailWarnings: string[] = [];
  const smtp = await getSmtpSettingsWithPassword();

  if (!isSmtpConfigured(smtp)) {
    console.warn(
      `[submit-popup-consultation] SMTP not configured; submission ${submission.id} saved without email`,
    );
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
    const adminEmail = adminPopupNotificationEmail(submissionPayload);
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
    console.error("[submit-popup-consultation] Admin notification failed", err);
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
      "[submit-popup-consultation]",
    );
  } catch (err) {
    console.error("[submit-popup-consultation] Auto-reply failed", err);
    emailWarnings.push("auto_reply_failed");
  }

  if (emailWarnings.length > 0) {
    console.warn(
      `[submit-popup-consultation] submission ${submission.id} email warnings:`,
      emailWarnings.join(", "),
    );
  }

  return { ok: true, eventId, emailWarnings: emailWarnings.length ? emailWarnings : undefined };
}
