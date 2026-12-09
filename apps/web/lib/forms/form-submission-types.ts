import type { Prisma } from "@repo/db";

import { formatSubmissionSelections, parseSubmissionMetadata } from "./submission-metadata";

/** Database `source` values for popup submissions. */
export const POPUP_FORM_SOURCES = ["home-popup"] as const;

/** Database `source` values for consultation / contact submissions. */
export const CONSULTATION_FORM_SOURCES = [
  "hero-consultation",
  "contact-section",
  "contact",
] as const;

export const FORM_SUBMISSION_TYPE_LABELS = {
  popup: "Popup Form",
  consultation: "Book a Free Consultation",
  career: "Career Application",
} as const;

export type FormSubmissionTypeFilter = "all" | "popup" | "consultation" | "career";

export function resolveFormSubmissionTypeFilter(
  raw: string | undefined,
): FormSubmissionTypeFilter {
  if (raw === "popup" || raw === "consultation" || raw === "career") return raw;
  return "all";
}

export function isPopupFormSource(source: string): boolean {
  return (POPUP_FORM_SOURCES as readonly string[]).includes(source);
}

/** Consultation form on a landing page, tagged with its path, e.g. "page:/crm-software-morbi". */
export const PAGE_FORM_SOURCE_PREFIX = "page:";

export function isConsultationFormSource(source: string): boolean {
  return (CONSULTATION_FORM_SOURCES as readonly string[]).includes(source) || source.startsWith(PAGE_FORM_SOURCE_PREFIX);
}

export function getFormSubmissionTypeLabel(source: string): string {
  if (isPopupFormSource(source)) return FORM_SUBMISSION_TYPE_LABELS.popup;
  if (source.startsWith(PAGE_FORM_SOURCE_PREFIX)) {
    return `${FORM_SUBMISSION_TYPE_LABELS.consultation} (${source.slice(PAGE_FORM_SOURCE_PREFIX.length)})`;
  }
  if (isConsultationFormSource(source)) return FORM_SUBMISSION_TYPE_LABELS.consultation;
  if (source === "career-application") return FORM_SUBMISSION_TYPE_LABELS.career;
  return source;
}

export function buildFormTypeWhere(
  formType: FormSubmissionTypeFilter,
): Prisma.FormSubmissionWhereInput {
  if (formType === "popup") {
    return { source: { in: [...POPUP_FORM_SOURCES] } };
  }
  if (formType === "consultation") {
    return {
      OR: [{ source: { in: [...CONSULTATION_FORM_SOURCES] } }, { source: { startsWith: PAGE_FORM_SOURCE_PREFIX } }],
    };
  }
  if (formType === "career") {
    return { source: "career-application" };
  }
  return {};
}

export function formatSelectedOptionsForTable(row: {
  source: string;
  metadata: unknown;
  message: string;
  companyName: string | null;
  subject: string;
}): string {
  if (isPopupFormSource(row.source)) {
    const metadata = parseSubmissionMetadata(row.metadata);
    const formatted = formatSubmissionSelections(metadata);
    if (formatted === "—") return "—";
    return formatted.replace(/\n/g, " · ");
  }

  const parts: string[] = [];
  if (row.companyName?.trim()) {
    parts.push(row.companyName.trim());
  }
  const subject = row.subject.trim();
  if (
    subject &&
    subject !== "Contact Form" &&
    subject !== "Home Popup Consultation" &&
    !subject.startsWith("Career Application:")
  ) {
    parts.push(subject);
  }

  if (parts.length > 0) {
    return parts.join(" · ");
  }

  const message = row.message.trim();
  if (!message) return "—";
  const firstLine = message.split("\n")[0]?.trim() ?? "";
  if (firstLine.length <= 120) return firstLine;
  return `${firstLine.slice(0, 117)}…`;
}
