import { prisma } from "@repo/db";
import { Suspense } from "react";

import { AdminPageError } from "@/components/admin-page-error";
import {
  buildFormTypeWhere,
  FORM_SUBMISSION_TYPE_LABELS,
  formatSelectedOptionsForTable,
  getFormSubmissionTypeLabel,
} from "@/lib/forms/form-submission-types";
import { getFormFeatureErrorMessage, isFormSubmissionPrismaReady } from "@/lib/forms/prisma-forms";
import {
  buildFormSubmissionsWhere,
  DEFAULT_PAGE_SIZE,
  getFormSubmissionsPageRange,
  parseFormSubmissionsQuery,
} from "@/modules/forms/form-submissions-utils";
import { FormSubmissionsPagination } from "@/modules/forms/form-submissions-pagination";
import { FormSubmissionsTable, type FormSubmissionRow } from "@/modules/forms/form-submissions-table";
import {
  FormSubmissionsTypeTabs,
  type FormSubmissionTypeCounts,
} from "@/modules/forms/form-submissions-type-tabs";
import { FormSubmissionsToolbar } from "@/modules/forms/form-submissions-toolbar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Search = Record<string, string | string[] | undefined>;

type PageProps = {
  searchParams?: Promise<Search>;
};

function getPageDescription(formType: ReturnType<typeof parseFormSubmissionsQuery>["formType"]) {
  if (formType === "popup") {
    return `Submissions from the ${FORM_SUBMISSION_TYPE_LABELS.popup.toLowerCase()} on the homepage.`;
  }
  if (formType === "consultation") {
    return `Submissions from ${FORM_SUBMISSION_TYPE_LABELS.consultation.toLowerCase()} forms across the site.`;
  }
  if (formType === "career") {
    return `Submissions from the ${FORM_SUBMISSION_TYPE_LABELS.career.toLowerCase()} form.`;
  }
  return "View and manage popup, consultation and career form submissions in one place.";
}

export default async function AdminFormSubmissionsPage(props: PageProps) {
  if (!isFormSubmissionPrismaReady()) {
    return (
      <AdminPageError
        title="Form Submissions unavailable"
        message="Prisma client is out of date. Run npm run db:generate from the repo root, then restart the dev server."
      />
    );
  }

  const raw = (await props.searchParams) ?? {};
  const query = parseFormSubmissionsQuery(raw);
  const where = buildFormSubmissionsWhere(query);
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
  const formType = query.formType ?? "all";

  let total = 0;
  let unreadCount = 0;
  let readCount = 0;
  let typeCounts: FormSubmissionTypeCounts = { all: 0, popup: 0, consultation: 0, career: 0 };
  let rows: Awaited<ReturnType<typeof prisma.formSubmission.findMany>> = [];
  let jobPosts: { id: string; title: string }[] = [];

  const countsWhere = buildFormSubmissionsWhere({ ...query, status: "all" });
  const searchOnlyWhere = buildFormSubmissionsWhere({ ...query, status: "all", formType: "all" });

  try {
    [
      total,
      unreadCount,
      readCount,
      typeCounts.all,
      typeCounts.popup,
      typeCounts.consultation,
      typeCounts.career,
      jobPosts,
    ] = await Promise.all([
      prisma.formSubmission.count({ where }),
      prisma.formSubmission.count({ where: { ...countsWhere, status: "UNREAD" } }),
      prisma.formSubmission.count({ where: { ...countsWhere, status: "READ" } }),
      prisma.formSubmission.count({ where: searchOnlyWhere }),
      prisma.formSubmission.count({
        where: { AND: [searchOnlyWhere, buildFormTypeWhere("popup")] },
      }),
      prisma.formSubmission.count({
        where: { AND: [searchOnlyWhere, buildFormTypeWhere("consultation")] },
      }),
      prisma.formSubmission.count({
        where: { AND: [searchOnlyWhere, buildFormTypeWhere("career")] },
      }),
      formType === "career"
        ? prisma.jobPost.findMany({
            orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
            select: { id: true, title: true },
          })
        : Promise.resolve([] as { id: string; title: string }[]),
    ]);
  } catch (err) {
    console.error("[admin/form-submissions] load failed", err);
    return (
      <AdminPageError title="Form Submissions could not load" message={getFormFeatureErrorMessage(err)} />
    );
  }

  const { totalPages } = getFormSubmissionsPageRange({
    page: query.page ?? 1,
    pageSize,
    total,
  });
  const page = Math.min(query.page ?? 1, totalPages);
  const skip = (page - 1) * pageSize;

  try {
    rows = await prisma.formSubmission.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    });
  } catch (err) {
    console.error("[admin/form-submissions] load failed", err);
    return (
      <AdminPageError title="Form Submissions could not load" message={getFormFeatureErrorMessage(err)} />
    );
  }

  const tableRows: FormSubmissionRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    selectedOptions: formatSelectedOptionsForTable({
      source: r.source,
      metadata: r.metadata,
      message: r.message,
      companyName: r.companyName,
      subject: r.subject,
    }),
    formType: getFormSubmissionTypeLabel(r.source),
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Form Submissions</h1>
        <p className="text-sm text-muted-foreground">{getPageDescription(formType)}</p>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <Suspense fallback={<div className="h-12 animate-pulse border-b bg-muted/40" />}>
          <FormSubmissionsTypeTabs active={formType} counts={typeCounts} />
        </Suspense>

        <Suspense
          fallback={
            <div className="flex gap-2 p-4 animate-pulse">
              <div className="h-9 flex-1 max-w-md rounded-md bg-muted" />
              <div className="h-9 w-32 rounded-md bg-muted" />
            </div>
          }
        >
          <FormSubmissionsToolbar
            query={query}
            total={total}
            statusCounts={{ unread: unreadCount, read: readCount }}
            jobPosts={jobPosts}
          />
        </Suspense>
      </div>

      <FormSubmissionsTable rows={tableRows} page={page} pageSize={pageSize} />

      <FormSubmissionsPagination query={{ ...query, page }} total={total} />
    </div>
  );
}
