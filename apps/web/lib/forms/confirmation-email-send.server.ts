import type { ConsultationSubmission } from "./email-templates";
import { buildUserConfirmationEmail } from "./confirmation-email-build.server";
import { normalizeRecipientEmail } from "@/lib/smtp/mail-from";
import { sendMailViaSmtp } from "@/lib/smtp/send-mail";

type SubmissionFields = Pick<
  ConsultationSubmission,
  "name" | "email" | "phone" | "subject" | "message" | "companyName"
>;

/**
 * Sends the user confirmation email. Plain text is sent first for deliverability
 * to Gmail, Outlook, and Hotmail. HTML + attachments are only attempted if plain
 * text fails (e.g. strict provider that requires multipart).
 */
export async function sendUserConfirmationMail(
  submission: SubmissionFields,
  logTag = "[confirmation-email]",
): Promise<void> {
  const autoReply = await buildUserConfirmationEmail(submission);
  const to = normalizeRecipientEmail(submission.email);

  const plainPayload = {
    to,
    subject: autoReply.subject,
    text: autoReply.text,
  };

  try {
    await sendMailViaSmtp(plainPayload);
    return;
  } catch (err) {
    console.warn(`${logTag} Plain text confirmation failed, retrying with HTML`, err);
  }

  await sendMailViaSmtp({
    ...plainPayload,
    html: autoReply.html,
    attachments: autoReply.attachments,
  });
}
