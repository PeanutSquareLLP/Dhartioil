import { getSiteName } from "@/lib/site-identity";
import { prisma } from "@repo/db";

import { CONFIRMATION_EMAIL_LAYOUT } from "./confirmation-email-layout";
import {
  escapeHtmlAttribute,
  normalizeEmailHtmlBodyForStorage,
  normalizeStoredEmailAssetPath,
  resolveEmailAssetUrlForDelivery,
} from "./email-asset-url";
import { isPrismaTableMissingError } from "./prisma-forms";

export type { ConfirmationEmailPayload, EmailInlineAttachment } from "./confirmation-email-payload";

export { CONFIRMATION_EMAIL_LAYOUT } from "./confirmation-email-layout";
export {
  getPublicSiteOriginForEmail,
  normalizeEmailHtmlBodyForStorage,
  normalizeStoredEmailAssetPath,
  resolveEmailAssetUrlForDelivery,
  resolveEmailHtmlBodyAssets,
  toAbsoluteEmailAssetUrl,
} from "./email-asset-url";

export type FormConfirmationEmailTemplateData = {
  subject: string;
  title: string;
  htmlBody: string;
  textBody: string;
  headerImageUrl: string | null;
};

const TEMPLATE_ID = "default";

const DEFAULT_SUBJECT = "We received your consultation request";
const DEFAULT_TITLE = "Thank you, {{name}}!";

const DEFAULT_HTML_BODY = `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${CONFIRMATION_EMAIL_LAYOUT.bodyColor};">Thank you for reaching out to PeanutSquare. We have received your request and our team will get back to you shortly.</p>
<p style="margin:0;font-size:15px;line-height:1.6;color:${CONFIRMATION_EMAIL_LAYOUT.bodyColor};">Best regards,<br/>PeanutSquare Team</p>`;

const DEFAULT_TEXT_BODY = `Hi {{name}},

Thank you for reaching out to PeanutSquare. We have received your request and our team will get back to you shortly.

Best regards,
PeanutSquare Team`;

export const CONFIRMATION_EMAIL_PLACEHOLDERS = [
  "{{name}}",
  "{{email}}",
  "{{phone}}",
  "{{subject}}",
  "{{message}}",
  "{{companyName}}",
] as const;

type ConfirmationEmailTemplateClient = {
  findUnique: (args: {
    where: { id: string };
  }) => Promise<{
    subject: string;
    title: string;
    htmlBody: string;
    textBody: string;
    headerImageUrl: string | null;
  } | null>;
  upsert: (args: {
    where: { id: string };
    create: Record<string, unknown>;
    update: Record<string, unknown>;
  }) => Promise<unknown>;
};

export function getConfirmationEmailTemplateClient(): ConfirmationEmailTemplateClient | null {
  const client = prisma as unknown as {
    formConfirmationEmailTemplate?: ConfirmationEmailTemplateClient;
  };
  const delegate = client.formConfirmationEmailTemplate;
  if (!delegate?.findUnique || !delegate?.upsert) return null;
  return delegate;
}

export function isConfirmationEmailTemplateClientMissing(): boolean {
  return getConfirmationEmailTemplateClient() === null;
}

export function getDefaultConfirmationEmailTemplate(): FormConfirmationEmailTemplateData {
  return {
    subject: DEFAULT_SUBJECT,
    title: DEFAULT_TITLE,
    htmlBody: DEFAULT_HTML_BODY,
    textBody: DEFAULT_TEXT_BODY,
    headerImageUrl: null,
  };
}

type PlaceholderVars = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  companyName?: string | null;
};

export function applyConfirmationPlaceholders(template: string, vars: PlaceholderVars): string {
  const company = vars.companyName?.trim() ?? "";
  return template
    .replaceAll("{{name}}", vars.name)
    .replaceAll("{{email}}", vars.email)
    .replaceAll("{{phone}}", vars.phone)
    .replaceAll("{{subject}}", vars.subject)
    .replaceAll("{{message}}", vars.message)
    .replaceAll("{{companyName}}", company)
    .replaceAll("{{site}}", getSiteName());
}

/** Escape dynamic values before inserting into HTML email templates. */
export function escapeHtmlForEmail(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Like applyConfirmationPlaceholders but HTML-safe; message newlines become `<br>`. */
export function applyConfirmationHtmlPlaceholders(template: string, vars: PlaceholderVars): string {
  const company = vars.companyName?.trim() ?? "";
  const messageHtml = escapeHtmlForEmail(vars.message).replace(/\n/g, "<br>");
  return template
    .replaceAll("{{name}}", escapeHtmlForEmail(vars.name))
    .replaceAll("{{email}}", escapeHtmlForEmail(vars.email))
    .replaceAll("{{phone}}", escapeHtmlForEmail(vars.phone))
    .replaceAll("{{subject}}", escapeHtmlForEmail(vars.subject))
    .replaceAll("{{message}}", messageHtml)
    .replaceAll("{{companyName}}", escapeHtmlForEmail(company))
    .replaceAll("{{site}}", escapeHtmlForEmail(getSiteName()));
}

function buildHeaderImageHtml(imageSrc: string | null): string {
  if (!imageSrc) return "";
  let src = imageSrc;
  if (!src.startsWith("cid:") && !/^https?:\/\//i.test(src)) {
    src =
      resolveEmailAssetUrlForDelivery(src, { allowLoopback: true, preferHttps: true }) ?? "";
  }
  if (!src) return "";
  const safeSrc = escapeHtmlAttribute(src);
  const width = CONFIRMATION_EMAIL_LAYOUT.maxContentWidth;
  return `<tr>
<td align="center" style="padding:0;margin:0;line-height:0;font-size:0;background-color:${CONFIRMATION_EMAIL_LAYOUT.cardBackground};">
<img src="${safeSrc}" alt="PeanutSquare" width="${width}" height="auto" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;border-radius:12px 12px 0 0;-ms-interpolation-mode:bicubic;" />
</td>
</tr>`;
}

export function buildTitleHtml(title: string): string {
  const { titleColor } = CONFIRMATION_EMAIL_LAYOUT;
  return `<h1 style="margin:0 0 16px;font-size:22px;font-weight:600;color:${titleColor};">${title}</h1>`;
}

/** Exported for tests — wraps title + body in the standard confirmation email shell. */
export function wrapConfirmationEmailHtml(
  titleHtml: string,
  innerHtml: string,
  headerImageUrl: string | null,
): string {
  const { canvasBackground, cardBackground, maxContentWidth, bodyColor } = CONFIRMATION_EMAIL_LAYOUT;
  const headerRow = buildHeaderImageHtml(headerImageUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background-color:${canvasBackground};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${canvasBackground};padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="${maxContentWidth}" cellpadding="0" cellspacing="0" style="max-width:${maxContentWidth}px;width:100%;background-color:${cardBackground};border-radius:12px;overflow:hidden;">
${headerRow}
<tr><td style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:${bodyColor};padding:32px 28px;">
${titleHtml}
${innerHtml}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function mapRowToTemplate(row: {
  subject: string;
  title: string;
  htmlBody: string;
  textBody: string;
  headerImageUrl: string | null;
}): FormConfirmationEmailTemplateData {
  return {
    subject: row.subject,
    title: row.title,
    htmlBody: row.htmlBody,
    textBody: row.textBody,
    headerImageUrl: row.headerImageUrl,
  };
}

export async function getFormConfirmationEmailTemplate(): Promise<FormConfirmationEmailTemplateData> {
  const delegate = getConfirmationEmailTemplateClient();
  if (!delegate) return getDefaultConfirmationEmailTemplate();

  try {
    const row = await delegate.findUnique({
      where: { id: TEMPLATE_ID },
    });
    if (!row) return getDefaultConfirmationEmailTemplate();
    return mapRowToTemplate(row);
  } catch (err) {
    if (isPrismaTableMissingError(err)) return getDefaultConfirmationEmailTemplate();
    throw err;
  }
}

export async function upsertFormConfirmationEmailTemplate(
  data: FormConfirmationEmailTemplateData,
): Promise<void> {
  const delegate = getConfirmationEmailTemplateClient();
  if (!delegate) {
    throw new Error(
      "Email template database client is not loaded. Run npm run db:generate from the repo root, then restart the dev server.",
    );
  }

  const headerImageUrl = normalizeStoredEmailAssetPath(data.headerImageUrl);
  const htmlBody = normalizeEmailHtmlBodyForStorage(data.htmlBody);

  try {
    await delegate.upsert({
      where: { id: TEMPLATE_ID },
      create: {
        id: TEMPLATE_ID,
        subject: data.subject,
        title: data.title,
        htmlBody,
        textBody: data.textBody,
        headerImageUrl,
      },
      update: {
        subject: data.subject,
        title: data.title,
        htmlBody,
        textBody: data.textBody,
        headerImageUrl,
      },
    });
  } catch (err) {
    if (isPrismaTableMissingError(err)) {
      throw new Error(
        "Email template table is missing. Run npm run db:deploy from the repo root, then refresh this page.",
      );
    }
    throw err;
  }
}

