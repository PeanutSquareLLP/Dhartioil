import { prisma } from "@repo/db";

import { getPublishedJobPostBySlug } from "@/modules/job-post/job-post.public";
import { saveCareerCvBuffer } from "./career-cv-upload";
import { sendUserConfirmationMail } from "./confirmation-email-send.server";
import { adminNotificationEmail } from "./email-templates";
import {
  careerApplicationFieldsSchema,
  type CareerApplicationFormInput,
} from "./career-application-schema";
import { resolveSubmissionIpFields } from "./ip-location";
import { resolveNotificationRecipients } from "./resolve-notification-recipients";
import { isHoneypotTriggered, isRateLimited } from "./spam-guard";
import { getRecaptchaSettingsWithSecret, isRecaptchaConfigured } from "@/lib/recaptcha/settings";
import { verifyRecaptchaToken } from "@/lib/recaptcha/verify";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";

export type SubmitCareerApplicationResult =
  | { ok: true; emailWarnings?: string[] }
  | {
      ok: false;
      code: "validation" | "honeypot" | "rate_limit" | "recaptcha" | "server";
      message: string;
      details?: unknown;
    };

export type CareerCvUploadInput = {
  buffer: Buffer;
  fileName: string;
};

const CAREER_SOURCE = "career-application";

function buildApplicationMessage(data: CareerApplicationFormInput, jobTitle: string): string {
  const fitMessage = data.message?.trim();
  const lines = [
    `Role: ${jobTitle}`,
    `Job ID: ${data.jobId}`,
    `Current city: ${data.currentCity}`,
    "",
    `CV: on file${data.cvFileName ? ` (${data.cvFileName})` : ""}`,
  ];
  if (data.cvFileName) {
    lines.push(`CV file name: ${data.cvFileName}`);
  }
  if (data.resume) {
    lines.push(`Portfolio / LinkedIn: ${data.resume}`);
  }
  if (fitMessage) {
    lines.push("", "Why they're a good fit:", fitMessage);
  }
  return lines.join("\n");
}

export async function submitCareerApplication(
  body: unknown,
  ipAddress: string | null,
  options: { cvUpload: CareerCvUploadInput },
): Promise<SubmitCareerApplicationResult> {
  const parsed = careerApplicationFieldsSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Invalid form data",
      details: parsed.error.flatten(),
    };
  }

  const fields = parsed.data;

  if (isHoneypotTriggered(fields.website)) {
    return { ok: false, code: "honeypot", message: "Invalid submission" };
  }

  const job = await getPublishedJobPostBySlug(fields.jobId);
  if (!job) {
    return { ok: false, code: "validation", message: "Selected role is no longer available" };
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
    console.error("[submit-career-application] Rate limit check failed", err);
  }

  const recaptcha = await getRecaptchaSettingsWithSecret();
  if (isRecaptchaConfigured(recaptcha)) {
    const token = fields.recaptchaToken?.trim();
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

  let cvUrl: string;
  try {
    const saved = await saveCareerCvBuffer(options.cvUpload.fileName, options.cvUpload.buffer);
    cvUrl = saved.storageKey;
  } catch (err) {
    console.error("[submit-career-application] CV upload failed", err);
    const message = err instanceof Error ? err.message : "Unable to upload CV";
    return { ok: false, code: "validation", message };
  }

  const data: CareerApplicationFormInput = {
    ...fields,
    cvUrl,
    cvFileName: options.cvUpload.fileName.slice(0, 255),
  };

  const message = buildApplicationMessage(data, job.title);
  const subject = `Career Application: ${job.title}`;
  const ipFields = resolveSubmissionIpFields(ipAddress);

  let submission;
  try {
    submission = await prisma.formSubmission.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject,
        message,
        companyName: job.department,
        metadata: {
          jobId: job.id,
          jobTitle: job.title,
          currentCity: data.currentCity,
          cvUrl: data.cvUrl,
          cvFileName: data.cvFileName ?? null,
          resumeUrl: data.resume ?? null,
        },
        source: CAREER_SOURCE,
        ...ipFields,
      },
    });
  } catch (err) {
    console.error("[submit-career-application] Database save failed", err);
    return {
      ok: false,
      code: "server",
      message: "Unable to save your application. Please try again in a moment.",
    };
  }

  const emailWarnings: string[] = [];
  const smtp = await getSmtpSettingsWithPassword();

  if (!isSmtpConfigured(smtp)) {
    console.warn(
      `[submit-career-application] SMTP not configured; submission ${submission.id} saved without email`,
    );
    return { ok: true, emailWarnings: ["smtp_not_configured"] };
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
        subject: `New career application: ${job.title} — ${submission.name}`,
        text: adminEmail.text,
        replyTo: submission.email,
      });
    }
  } catch (err) {
    console.error("[submit-career-application] Admin notification failed", err);
    emailWarnings.push("admin_email_failed");
  }

  try {
    await sendUserConfirmationMail(
      {
        name: submission.name,
        email: submission.email,
        phone: submission.phone,
        subject: submission.subject,
        message: `Thank you for applying for the ${job.title} position at PeanutSquare. Our recruitment team will review your application and contact you soon.`,
        companyName: submission.companyName,
      },
      "[submit-career-application]",
    );
  } catch (err) {
    console.error("[submit-career-application] Auto-reply failed", err);
    emailWarnings.push("auto_reply_failed");
  }

  if (emailWarnings.length > 0) {
    console.warn(
      `[submit-career-application] submission ${submission.id} email warnings:`,
      emailWarnings.join(", "),
    );
  }

  return { ok: true, emailWarnings: emailWarnings.length ? emailWarnings : undefined };
}
