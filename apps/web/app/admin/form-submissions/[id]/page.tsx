import { prisma } from "@repo/db";
import { notFound } from "next/navigation";

import { AdminBackLink } from "@/components/admin-back-link";
import { AdminPageError } from "@/components/admin-page-error";
import { Badge } from "@/components/ui/badge";
import { getFormSubmissionTypeLabel } from "@/lib/forms/form-submission-types";
import { formatIpWithLocation } from "@/lib/forms/ip-location";
import { getFormFeatureErrorMessage, isFormSubmissionPrismaReady } from "@/lib/forms/prisma-forms";
import {
  formatSubmissionSelections,
  parseCareerSubmissionMetadata,
  parseSubmissionMetadata,
} from "@/lib/forms/submission-metadata";
import { formatFormSubmissionDate } from "@/modules/forms/form-submissions-utils";
import { SubmissionDetailActions } from "@/modules/forms/submission-detail-actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Props = {
  params: Promise<{ id: string }>;
};

type DetailRow = {
  label: string;
  value: string;
  href?: string;
};

export default async function AdminFormSubmissionDetailPage(props: Props) {
  if (!isFormSubmissionPrismaReady()) {
    return (
      <AdminPageError
        title="Submission unavailable"
        message="Prisma client is out of date. Run npm run db:generate from the repo root, then restart the dev server."
      />
    );
  }

  const { id } = await props.params;
  let submission: Awaited<ReturnType<typeof prisma.formSubmission.findUnique>> = null;

  try {
    submission = await prisma.formSubmission.findUnique({ where: { id } });
  } catch (err) {
    console.error("[admin/form-submissions/detail] load failed", err);
    return (
      <AdminPageError title="Submission could not load" message={getFormFeatureErrorMessage(err)} />
    );
  }

  if (!submission) notFound();

  const metadata = parseSubmissionMetadata(submission.metadata);
  const careerMeta = parseCareerSubmissionMetadata(submission.metadata);
  const selectionSummary = formatSubmissionSelections(metadata);

  const detailRows: DetailRow[] = [{ label: "Name", value: submission.name }];

  if (submission.firstName || submission.lastName) {
    detailRows.push({ label: "First name", value: submission.firstName ?? "—" });
    detailRows.push({ label: "Last name", value: submission.lastName ?? "—" });
  }

  detailRows.push(
    { label: "Email", value: submission.email },
    { label: "Phone", value: submission.phone },
    { label: "Subject", value: submission.subject },
    { label: "Company", value: submission.companyName ?? "—" },
  );

  if (careerMeta?.jobTitle) {
    detailRows.push({ label: "Role", value: careerMeta.jobTitle });
  }
  if (careerMeta?.currentCity) {
    detailRows.push({ label: "Current city", value: careerMeta.currentCity });
  }
  if (careerMeta?.cvUrl) {
    detailRows.push({
      label: "CV",
      value: careerMeta.cvFileName?.trim() || "Download CV",
      href: `/api/admin/form-submissions/${submission.id}/cv`,
    });
  }
  if (careerMeta?.resumeUrl) {
    detailRows.push({
      label: "Portfolio / LinkedIn",
      value: careerMeta.resumeUrl,
      href: careerMeta.resumeUrl,
    });
  }

  if (submission.consentAccepted != null) {
    detailRows.push({ label: "Consent", value: submission.consentAccepted ? "Yes" : "No" });
  }

  if (metadata?.selections?.length) {
    detailRows.push({ label: "Popup selections", value: selectionSummary });
  }

  detailRows.push(
    { label: "Message", value: submission.message },
    { label: "Form type", value: getFormSubmissionTypeLabel(submission.source) },
    { label: "Source", value: submission.source },
    {
      label: "IP address",
      value: formatIpWithLocation(submission.ipAddress, submission.ipCity, submission.ipCountry),
    },
    { label: "Submitted", value: formatFormSubmissionDate(submission.createdAt) },
  );

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminBackLink href="/admin/form-submissions" label="Back to Form Submissions" />
          <h1 className="text-2xl font-semibold tracking-tight">Submission details</h1>
          <p className="text-sm text-muted-foreground font-mono">{submission.id}</p>
        </div>
        <Badge variant={submission.status === "UNREAD" ? "default" : "outline"}>{submission.status}</Badge>
      </div>

      <SubmissionDetailActions id={submission.id} name={submission.name} status={submission.status} />

      <dl className="rounded-xl border bg-card divide-y text-sm">
        {detailRows.map((row) => (
          <div key={row.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-medium text-muted-foreground">{row.label}</dt>
            <dd className="whitespace-pre-wrap break-words">
              {row.href ? (
                <a
                  href={row.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  {row.value}
                </a>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
