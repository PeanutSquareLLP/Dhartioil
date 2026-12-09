import { popupSelectionSchema } from "./home-popup-schema";

export type SubmissionMetadata = {
  selections?: Array<{
    stepId: string;
    optionId: string;
    label?: string;
    imageUrl?: string;
  }>;
};

export type CareerSubmissionMetadata = {
  jobId?: string;
  jobTitle?: string;
  currentCity?: string;
  cvUrl?: string;
  cvFileName?: string | null;
  resumeUrl?: string | null;
};

export function parseSubmissionMetadata(value: unknown): SubmissionMetadata | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.selections)) return null;

  const selections = record.selections
    .map((item) => popupSelectionSchema.safeParse(item))
    .filter((result) => result.success)
    .map((result) => result.data);

  return { selections };
}

export function parseCareerSubmissionMetadata(value: unknown): CareerSubmissionMetadata | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const jobId = typeof record.jobId === "string" ? record.jobId : undefined;
  const jobTitle = typeof record.jobTitle === "string" ? record.jobTitle : undefined;
  const currentCity = typeof record.currentCity === "string" ? record.currentCity : undefined;
  const cvUrl = typeof record.cvUrl === "string" ? record.cvUrl : undefined;
  const cvFileName =
    typeof record.cvFileName === "string"
      ? record.cvFileName
      : record.cvFileName === null
        ? null
        : undefined;
  const resumeUrl =
    typeof record.resumeUrl === "string"
      ? record.resumeUrl
      : record.resumeUrl === null
        ? null
        : undefined;

  if (!jobId && !jobTitle && !currentCity && !cvUrl && !resumeUrl) return null;
  return { jobId, jobTitle, currentCity, cvUrl, cvFileName, resumeUrl };
}

export function formatSubmissionSelections(metadata: SubmissionMetadata | null): string {
  if (!metadata?.selections?.length) return "—";
  return metadata.selections
    .map((selection, index) => {
      const label = selection.label?.trim() || selection.optionId;
      return `Step ${index + 1}: ${label}`;
    })
    .join("\n");
}
