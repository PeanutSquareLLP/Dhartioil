import type { ConsultationSubmission } from "./email-templates";
import {
  applyConfirmationHtmlPlaceholders,
  applyConfirmationPlaceholders,
  buildTitleHtml,
  getFormConfirmationEmailTemplate,
  wrapConfirmationEmailHtml,
} from "./confirmation-email-template";
import type { ConfirmationEmailPayload, EmailInlineAttachment } from "./confirmation-email-payload";
import {
  embedLocalImagesInEmailHtml,
  resolveHeaderImageForEmail,
} from "./email-inline-assets.server";
import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";

export type { ConfirmationEmailPayload, EmailInlineAttachment } from "./confirmation-email-payload";

export async function buildUserConfirmationEmail(
  submission: Pick<
    ConsultationSubmission,
    "name" | "email" | "phone" | "subject" | "message" | "companyName"
  >,
): Promise<ConfirmationEmailPayload> {
  const template = await getFormConfirmationEmailTemplate();
  const vars = {
    name: submission.name,
    email: submission.email,
    phone: submission.phone,
    subject: submission.subject,
    message: submission.message,
    companyName: submission.companyName,
  };

  const subject = applyConfirmationPlaceholders(template.subject, vars);
  const text = applyConfirmationPlaceholders(template.textBody, vars);
  const titleHtml = buildTitleHtml(applyConfirmationHtmlPlaceholders(template.title, vars));
  const innerHtmlRaw = sanitizeCmsHtml(applyConfirmationHtmlPlaceholders(template.htmlBody, vars));

  const header = await resolveHeaderImageForEmail(template.headerImageUrl);
  if (template.headerImageUrl?.trim() && !header.src) {
    console.warn(
      "[confirmation-email] Header image omitted: set SITE_URL to your public https domain, or ensure the file exists under public/uploads.",
    );
  }

  const shellHtml = wrapConfirmationEmailHtml(titleHtml, innerHtmlRaw, header.src);
  const embedded = await embedLocalImagesInEmailHtml(shellHtml);

  const attachments: EmailInlineAttachment[] = [];
  if (header.attachment) attachments.push(header.attachment);
  attachments.push(...embedded.attachments);

  return {
    subject,
    text,
    html: embedded.html,
    attachments: attachments.length > 0 ? attachments : undefined,
  };
}
