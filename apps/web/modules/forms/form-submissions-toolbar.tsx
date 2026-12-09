"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { FormSubmissionsListQuery, FormSubmissionsStatusCounts } from "./form-submissions-utils";

export type JobPostOption = {
  id: string;
  title: string;
};

type Props = {
  query: FormSubmissionsListQuery;
  total: number;
  statusCounts: FormSubmissionsStatusCounts;
  jobPosts?: JobPostOption[];
};

export function FormSubmissionsToolbar({ query, total, statusCounts, jobPosts = [] }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const showCareerFilters = query.formType === "career";

  function updateParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === undefined || v === "") params.delete(k);
      else params.set(k, v);
    }
    startTransition(() => {
      router.push(`/admin/form-submissions?${params.toString()}`);
    });
  }

  const exportParams = new URLSearchParams();
  if (query.formType && query.formType !== "all") {
    exportParams.set("formType", query.formType);
  }
  if (query.q) exportParams.set("q", query.q);
  if (query.status && query.status !== "all") {
    exportParams.set("status", query.status);
  }
  if (query.jobId) exportParams.set("jobId", query.jobId);
  if (query.city) exportParams.set("city", query.city);
  if (query.role) exportParams.set("role", query.role);
  if (query.dateFrom) exportParams.set("from", query.dateFrom);
  if (query.dateTo) exportParams.set("to", query.dateTo);
  const exportHref = `/api/admin/form-submissions-export?${exportParams.toString()}`;

  const hasExtraFilters = Boolean(
    query.jobId || query.city || query.role || query.dateFrom || query.dateTo,
  );

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <form
          className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            updateParams({ q: fd.get("q")?.toString() ?? "", page: "1" });
          }}
        >
          <Input
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Search name, email, phone, options…"
            className="max-w-md"
          />
          <select
            name="status"
            defaultValue={query.status ?? "all"}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            onChange={(e) => updateParams({ status: e.target.value, page: "1" })}
          >
            <option value="all">All statuses</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
          <Button type="submit" variant="secondary" size="sm" disabled={pending}>
            Search
          </Button>
        </form>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default" className="tabular-nums">
              Unread: {statusCounts.unread}
            </Badge>
            <Badge variant="outline" className="tabular-nums">
              Read: {statusCounts.read}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              {total} submission{total === 1 ? "" : "s"}
              {(query.status && query.status !== "all") ||
              (query.formType && query.formType !== "all") ||
              hasExtraFilters
                ? " (filtered)"
                : ""}
            </span>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/form-submissions/template">
                <FileText className="mr-1.5 size-4" aria-hidden />
                Email template
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={exportHref}>Export CSV</Link>
            </Button>
          </div>
        </div>
      </div>

      {showCareerFilters ? (
        <form
          className="grid gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            updateParams({
              jobId: fd.get("jobId")?.toString() ?? "",
              city: fd.get("city")?.toString() ?? "",
              role: fd.get("role")?.toString() ?? "",
              from: fd.get("from")?.toString() ?? "",
              to: fd.get("to")?.toString() ?? "",
              page: "1",
            });
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="jobId" className="text-xs font-medium text-muted-foreground">
              Job post
            </label>
            <select
              id="jobId"
              name="jobId"
              defaultValue={query.jobId ?? ""}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">All jobs</option>
              {jobPosts.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="city" className="text-xs font-medium text-muted-foreground">
              Current city
            </label>
            <Input id="city" name="city" defaultValue={query.city ?? ""} placeholder="e.g. Ahmedabad" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="role" className="text-xs font-medium text-muted-foreground">
              Role
            </label>
            <Input id="role" name="role" defaultValue={query.role ?? ""} placeholder="Role title" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="from" className="text-xs font-medium text-muted-foreground">
              From
            </label>
            <Input id="from" name="from" type="date" defaultValue={query.dateFrom ?? ""} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="to" className="text-xs font-medium text-muted-foreground">
              To
            </label>
            <Input id="to" name="to" type="date" defaultValue={query.dateTo ?? ""} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="flex-1" disabled={pending}>
              Filter
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                updateParams({
                  jobId: "",
                  city: "",
                  role: "",
                  from: "",
                  to: "",
                  page: "1",
                })
              }
            >
              Clear
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
