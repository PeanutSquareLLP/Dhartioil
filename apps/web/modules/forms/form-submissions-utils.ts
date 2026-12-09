import type { FormSubmissionStatus, Prisma } from "@repo/db";

import {
  buildFormTypeWhere,
  resolveFormSubmissionTypeFilter,
  type FormSubmissionTypeFilter,
} from "@/lib/forms/form-submission-types";

export const DEFAULT_PAGE_SIZE = 10;

/** Parse YYYY-MM-DD into start/end of day for filtering. */
export function parseDateInput(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return undefined;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  if (endOfDay) return new Date(y, mo, d, 23, 59, 59, 999);
  return new Date(y, mo, d, 0, 0, 0, 0);
}

export type FormSubmissionsListQuery = {
  q?: string;
  status?: "all" | "unread" | "read";
  formType?: FormSubmissionTypeFilter;
  /** Career application filters (metadata JSON + createdAt). */
  jobId?: string;
  city?: string;
  role?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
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

export function parseFormSubmissionsQuery(
  raw: Record<string, string | string[] | undefined>,
): FormSubmissionsListQuery {
  const page = Math.max(1, Number.parseInt(pickParam(raw, "page") ?? "1", 10) || 1);

  const statusRaw = pickParam(raw, "status");
  const status =
    statusRaw === "unread" || statusRaw === "read" ? statusRaw : ("all" as const);

  return {
    q: pickParam(raw, "q"),
    status,
    formType: resolveFormSubmissionTypeFilter(pickParam(raw, "formType")),
    jobId: pickParam(raw, "jobId"),
    city: pickParam(raw, "city"),
    role: pickParam(raw, "role"),
    dateFrom: pickParam(raw, "from"),
    dateTo: pickParam(raw, "to"),
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

export type FormSubmissionsStatusCounts = {
  unread: number;
  read: number;
};

export function buildFormSubmissionsWhere(
  query: FormSubmissionsListQuery,
): Prisma.FormSubmissionWhereInput {
  const conditions: Prisma.FormSubmissionWhereInput[] = [];

  const typeWhere = buildFormTypeWhere(query.formType ?? "all");
  if (Object.keys(typeWhere).length > 0) {
    conditions.push(typeWhere);
  }

  if (query.status === "unread") {
    conditions.push({ status: "UNREAD" satisfies FormSubmissionStatus });
  } else if (query.status === "read") {
    conditions.push({ status: "READ" satisfies FormSubmissionStatus });
  }

  if (query.q) {
    const q = query.q;
    conditions.push({
      OR: [
        { name: { contains: q } },
        { email: { contains: q } },
        { phone: { contains: q } },
        { subject: { contains: q } },
        { message: { contains: q } },
        { companyName: { contains: q } },
        { firstName: { contains: q } },
        { lastName: { contains: q } },
      ],
    });
  }

  if (query.jobId) {
    conditions.push({
      metadata: { path: "$.jobId", equals: query.jobId },
    });
  }

  if (query.city) {
    conditions.push({
      metadata: { path: "$.currentCity", string_contains: query.city },
    });
  }

  if (query.role) {
    conditions.push({
      metadata: { path: "$.jobTitle", string_contains: query.role },
    });
  }

  const from = parseDateInput(query.dateFrom, false);
  const to = parseDateInput(query.dateTo, true);
  if (from || to) {
    conditions.push({
      createdAt: {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
    });
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0]!;
  return { AND: conditions };
}

/** Build admin list URL preserving filters and pagination. */
export function buildFormSubmissionsListHref(
  query: FormSubmissionsListQuery,
  page: number,
): string {
  const params = new URLSearchParams();
  if (query.formType && query.formType !== "all") params.set("formType", query.formType);
  if (query.q) params.set("q", query.q);
  if (query.status && query.status !== "all") params.set("status", query.status);
  if (query.jobId) params.set("jobId", query.jobId);
  if (query.city) params.set("city", query.city);
  if (query.role) params.set("role", query.role);
  if (query.dateFrom) params.set("from", query.dateFrom);
  if (query.dateTo) params.set("to", query.dateTo);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/form-submissions?${qs}` : "/admin/form-submissions";
}

export function getFormSubmissionsPageRange(options: {
  page: number;
  pageSize: number;
  total: number;
}): { from: number; to: number; totalPages: number } {
  const totalPages = Math.max(1, Math.ceil(options.total / options.pageSize));
  const page = Math.min(Math.max(1, options.page), totalPages);
  const from = options.total === 0 ? 0 : (page - 1) * options.pageSize + 1;
  const to = options.total === 0 ? 0 : Math.min(page * options.pageSize, options.total);
  return { from, to, totalPages };
}

export function csvEscape(value: string): string {
  if (value.includes('"') || value.includes(",") || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

const submissionDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Display dates in Form Submissions as DD/MM/YYYY. */
export function formatFormSubmissionDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return submissionDateFormatter.format(date);
}
