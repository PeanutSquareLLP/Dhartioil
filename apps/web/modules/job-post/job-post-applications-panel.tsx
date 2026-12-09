import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatFormSubmissionDate } from "@/modules/forms/form-submissions-utils";
import {
  buildJobApplicationsHref,
  type CareerApplicationRow,
  type CareerApplicationsFilter,
} from "./job-post-applications";

type Props = {
  jobId: string;
  jobTitle: string;
  filter: CareerApplicationsFilter;
  rows: CareerApplicationRow[];
  total: number;
  page: number;
  totalPages: number;
};

export function JobPostApplicationsPanel({
  jobId,
  jobTitle,
  filter,
  rows,
  total,
  page,
  totalPages,
}: Props) {
  const prevHref = page > 1 ? buildJobApplicationsHref(jobId, filter, page - 1) : null;
  const nextHref = page < totalPages ? buildJobApplicationsHref(jobId, filter, page + 1) : null;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Applications</h2>
        <p className="text-sm text-muted-foreground">
          Career applications for this role. Filter by city, role title, or date.
        </p>
      </div>

      <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div className="space-y-1.5">
          <label htmlFor="city" className="text-xs font-medium text-muted-foreground">
            Current city
          </label>
          <Input id="city" name="city" defaultValue={filter.city ?? ""} placeholder="e.g. Ahmedabad" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="role" className="text-xs font-medium text-muted-foreground">
            Role
          </label>
          <Input
            id="role"
            name="role"
            defaultValue={filter.role ?? jobTitle}
            placeholder="Role title"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="from" className="text-xs font-medium text-muted-foreground">
            From
          </label>
          <Input id="from" name="from" type="date" defaultValue={filter.dateFrom ?? ""} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="to" className="text-xs font-medium text-muted-foreground">
            To
          </label>
          <Input id="to" name="to" type="date" defaultValue={filter.dateTo ?? ""} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="flex-1">
            Filter
          </Button>
          <Button asChild type="button" size="sm" variant="outline">
            <Link href={`/admin/job-posts/${jobId}`}>Clear</Link>
          </Button>
        </div>
      </form>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Applicant</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-muted-foreground">{r.email}</div>
                  <div className="text-xs text-muted-foreground">{r.phone}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">{r.currentCity ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.jobTitle ?? "—"}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatFormSubmissionDate(r.createdAt)}
                </TableCell>
                <TableCell>
                  <Badge variant={r.status === "UNREAD" ? "default" : "outline"}>{r.status}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/form-submissions/${r.id}`}>View</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No applications for this role yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {total} application{total === 1 ? "" : "s"}
          {totalPages > 1 ? ` · Page ${page} of ${totalPages}` : ""}
        </span>
        <div className="flex gap-2">
          {prevHref ? (
            <Button asChild size="sm" variant="outline">
              <Link href={prevHref}>Previous</Link>
            </Button>
          ) : null}
          {nextHref ? (
            <Button asChild size="sm" variant="outline">
              <Link href={nextHref}>Next</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
