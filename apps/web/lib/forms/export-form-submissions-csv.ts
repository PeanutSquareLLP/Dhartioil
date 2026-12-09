import { prisma } from "@repo/db";

import {
  formatSelectedOptionsForTable,
  getFormSubmissionTypeLabel,
} from "@/lib/forms/form-submission-types";
import { buildFormSubmissionsWhere, csvEscape, formatFormSubmissionDate, parseFormSubmissionsQuery } from "@/modules/forms/form-submissions-utils";

export async function buildFormSubmissionsCsv(
  rawQuery: Record<string, string | string[] | undefined>,
): Promise<string> {
  const query = parseFormSubmissionsQuery(rawQuery);
  const where = buildFormSubmissionsWhere(query);

  const rows = await prisma.formSubmission.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 10_000,
  });

  const headers = [
    "ID",
    "Form Type",
    "Name",
    "First Name",
    "Last Name",
    "Email",
    "Phone",
    "Selected Options",
    "Subject",
    "Message",
    "Company",
    "Consent",
    "Status",
    "Source",
    "IP",
    "IP City",
    "IP Country",
    "Submitted At",
  ];

  const lines = [
    headers.join(","),
    ...rows.map((r) => {
      const selectedOptions = formatSelectedOptionsForTable({
        source: r.source,
        metadata: r.metadata,
        message: r.message,
        companyName: r.companyName,
        subject: r.subject,
      });
      return [
        r.id,
        getFormSubmissionTypeLabel(r.source),
        r.name,
        r.firstName ?? "",
        r.lastName ?? "",
        r.email,
        r.phone,
        selectedOptions,
        r.subject,
        r.message,
        r.companyName ?? "",
        r.consentAccepted == null ? "" : r.consentAccepted ? "Yes" : "No",
        r.status,
        r.source,
        r.ipAddress ?? "",
        r.ipCity ?? "",
        r.ipCountry ?? "",
        formatFormSubmissionDate(r.createdAt),
      ]
        .map((c) => csvEscape(String(c)))
        .join(",");
    }),
  ];

  return lines.join("\n");
}
