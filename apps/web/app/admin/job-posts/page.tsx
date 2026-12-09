import Link from "next/link";
import { prisma } from "@repo/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JobPostStatusButton } from "@/modules/job-post/job-post-status-button";
import { countCareerApplicationsByJobId } from "@/modules/job-post/job-post-applications";

export default async function AdminJobPostsPage() {
  const [rows, appCounts] = await Promise.all([
    prisma.jobPost.findMany({
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        title: true,
        department: true,
        location: true,
        status: true,
        updatedAt: true,
      },
    }),
    countCareerApplicationsByJobId(),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Job posts</h1>
          <p className="text-sm text-muted-foreground">Open roles on the careers page.</p>
        </div>
        <Button asChild>
          <Link href="/admin/job-posts/new">New job post</Link>
        </Button>
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applications</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const count = appCounts.get(r.id) ?? 0;
              return (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.title}</TableCell>
                  <TableCell className="text-muted-foreground">{r.department}</TableCell>
                  <TableCell className="text-muted-foreground">{r.location}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{r.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/job-posts/${r.id}`}
                      className="text-sm font-medium tabular-nums text-primary underline-offset-4 hover:underline"
                    >
                      {count}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <JobPostStatusButton jobId={r.id} status={r.status} />
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/admin/job-posts/${r.id}`}>Edit</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No job posts yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
