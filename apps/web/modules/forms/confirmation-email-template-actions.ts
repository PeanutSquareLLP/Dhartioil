"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  normalizeEmailHtmlBodyForStorage,
  normalizeStoredEmailAssetPath,
  upsertFormConfirmationEmailTemplate,
} from "@/lib/forms/confirmation-email-template";
import { requirePermission } from "@/lib/rbac";
import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";

const saveSchema = z.object({
  subject: z.string().trim().min(1, "Subject is required").max(200),
  title: z.string().trim().min(1, "Title is required").max(300),
  htmlBody: z.string().trim().min(1, "Message body is required").max(100_000),
  textBody: z.string().trim().min(1, "Plain text body is required").max(50_000),
  headerImageUrl: z.union([z.string().trim().max(2000), z.literal("")]).optional(),
});

export async function saveConfirmationEmailTemplateAction(formData: FormData): Promise<void> {
  await requirePermission("form_submissions", "update");

  const parsed = saveSchema.safeParse({
    subject: formData.get("subject"),
    title: formData.get("title"),
    htmlBody: formData.get("htmlBody"),
    textBody: formData.get("textBody"),
    headerImageUrl: formData.get("headerImageUrl"),
  });

  if (!parsed.success) {
    throw new Error("Invalid template data");
  }

  const headerImageUrl = normalizeStoredEmailAssetPath(parsed.data.headerImageUrl?.trim() || null);
  const htmlBody = sanitizeCmsHtml(normalizeEmailHtmlBodyForStorage(parsed.data.htmlBody));

  await upsertFormConfirmationEmailTemplate({
    subject: parsed.data.subject,
    title: parsed.data.title,
    htmlBody,
    textBody: parsed.data.textBody,
    headerImageUrl,
  });

  revalidatePath("/admin/form-submissions");
  revalidatePath("/admin/form-submissions/template");
}
