import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { Badge } from "@/components/ui/badge";
import { JobPostForm } from "@/modules/job-post/job-post-form";
import { JobPostStatusButton } from "@/modules/job-post/job-post-status-button";
import { JobPostApplicationsPanel } from "@/modules/job-post/job-post-applications-panel";
import {
  listCareerApplications,
  parseCareerApplicationsFilter,
} from "@/modules/job-post/job-post-applications";

type Props = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function parseRequirements(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export default async function EditJobPostPage(props: Props) {
  const { id } = await props.params;
  const raw = (await props.searchParams) ?? {};
  const row = await prisma.jobPost.findUnique({ where: { id } });
  if (!row) notFound();

  const filter = parseCareerApplicationsFilter(raw, {
    jobId: row.id,
    // Pre-fill role with this job's title when no override in the URL
    role: "role" in raw ? undefined : row.title,
  });
  filter.jobId = row.id;

  const applications = await listCareerApplications(filter);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <AdminBackLink href="/admin/job-posts" label="Back to Job Posts" />
          <h1 className="text-2xl font-semibold tracking-tight">Edit job post</h1>
          <p className="text-sm text-muted-foreground">{row.title}</p>
          <div className="mt-2">
            <Badge variant="outline">{row.status}</Badge>
          </div>
        </div>
        <JobPostStatusButton jobId={row.id} status={row.status} size="default" />
      </div>

      <JobPostForm
        defaultValues={{
          id: row.id,
          title: row.title,
          slug: row.slug,
          department: row.department,
          location: row.location,
          type: row.type,
          experience: row.experience,
          description: row.description,
          requirements: parseRequirements(row.requirements),
          sortOrder: row.sortOrder,
          status: row.status,
        }}
      />

      <JobPostApplicationsPanel
        jobId={row.id}
        jobTitle={row.title}
        filter={filter}
        rows={applications.rows}
        total={applications.total}
        page={applications.page}
        totalPages={applications.totalPages}
      />
    </div>
  );
}
