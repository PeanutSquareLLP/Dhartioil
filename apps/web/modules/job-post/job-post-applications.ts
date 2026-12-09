import type { FormSubmissionStatus, Prisma } from "@repo/db";
import { prisma } from "@repo/db";

import { parseCareerSubmissionMetadata } from "@/lib/forms/submission-metadata";
import { parseDateInput } from "@/modules/forms/form-submissions-utils";

export { parseDateInput };

export const CAREER_APPLICATION_SOURCE = "career-application";
export const CAREER_APPLICATIONS_PAGE_SIZE = 10;

export type CareerApplicationsFilter = {
  jobId?: string;
  city?: string;
  role?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
};

export type CareerApplicationRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: FormSubmissionStatus;
  createdAt: Date;
  currentCity: string | null;
  jobTitle: string | null;
  jobId: string | null;
};

function pickParam(
  raw: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const v = raw[key];
  const s = Array.isArray(v) ? v[0] : v;
  const trimmed = s?.trim();
  return trimmed || undefined;
}

export function parseCareerApplicationsFilter(
  raw: Record<string, string | string[] | undefined>,
  defaults?: Partial<CareerApplicationsFilter>,
): CareerApplicationsFilter {
  const page = Math.max(1, Number.parseInt(pickParam(raw, "page") ?? "1", 10) || 1);
  return {
    jobId: pickParam(raw, "jobId") ?? defaults?.jobId,
    city: pickParam(raw, "city") ?? defaults?.city,
    role: pickParam(raw, "role") ?? defaults?.role,
    dateFrom: pickParam(raw, "from") ?? defaults?.dateFrom,
    dateTo: pickParam(raw, "to") ?? defaults?.dateTo,
    page,
    pageSize: defaults?.pageSize ?? CAREER_APPLICATIONS_PAGE_SIZE,
  };
}

/**
 * Build Prisma where for career applications using JSON metadata + createdAt.
 * Exported for unit tests.
 */
export function buildCareerApplicationsWhere(
  filter: CareerApplicationsFilter,
): Prisma.FormSubmissionWhereInput {
  const conditions: Prisma.FormSubmissionWhereInput[] = [
    { source: CAREER_APPLICATION_SOURCE },
  ];

  if (filter.jobId) {
    conditions.push({
      metadata: { path: "$.jobId", equals: filter.jobId },
    });
  }

  if (filter.city) {
    conditions.push({
      metadata: { path: "$.currentCity", string_contains: filter.city },
    });
  }

  if (filter.role) {
    conditions.push({
      metadata: { path: "$.jobTitle", string_contains: filter.role },
    });
  }

  const from = parseDateInput(filter.dateFrom, false);
  const to = parseDateInput(filter.dateTo, true);
  if (from || to) {
    conditions.push({
      createdAt: {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
    });
  }

  if (conditions.length === 1) return conditions[0]!;
  return { AND: conditions };
}

export async function listCareerApplications(filter: CareerApplicationsFilter): Promise<{
  rows: CareerApplicationRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const pageSize = filter.pageSize ?? CAREER_APPLICATIONS_PAGE_SIZE;
  const where = buildCareerApplicationsWhere(filter);
  const total = await prisma.formSubmission.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filter.page ?? 1), totalPages);
  const skip = (page - 1) * pageSize;

  const rows = await prisma.formSubmission.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip,
    take: pageSize,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
      metadata: true,
    },
  });

  return {
    total,
    page,
    pageSize,
    totalPages,
    rows: rows.map((r) => {
      const meta = parseCareerSubmissionMetadata(r.metadata);
      return {
        id: r.id,
        name: r.name,
        email: r.email,
        phone: r.phone,
        status: r.status,
        createdAt: r.createdAt,
        currentCity: meta?.currentCity ?? null,
        jobTitle: meta?.jobTitle ?? null,
        jobId: meta?.jobId ?? null,
      };
    }),
  };
}

/** Count career applications grouped by JobPost id (from metadata.jobId). */
export async function countCareerApplicationsByJobId(): Promise<Map<string, number>> {
  const rows = await prisma.formSubmission.findMany({
    where: { source: CAREER_APPLICATION_SOURCE },
    select: { metadata: true },
  });
  const counts = new Map<string, number>();
  for (const row of rows) {
    const meta = parseCareerSubmissionMetadata(row.metadata);
    if (!meta?.jobId) continue;
    counts.set(meta.jobId, (counts.get(meta.jobId) ?? 0) + 1);
  }
  return counts;
}

export function buildJobApplicationsHref(
  jobId: string,
  filter: CareerApplicationsFilter,
  page: number,
): string {
  const params = new URLSearchParams();
  if (filter.city) params.set("city", filter.city);
  if (filter.role) params.set("role", filter.role);
  if (filter.dateFrom) params.set("from", filter.dateFrom);
  if (filter.dateTo) params.set("to", filter.dateTo);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/job-posts/${jobId}?${qs}` : `/admin/job-posts/${jobId}`;
}
