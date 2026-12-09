import Link from "next/link";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listKnowledgeSectionsWithMeta } from "@/modules/knowledge/knowledge-taxonomy.service";

export default async function AdminKnowledgeSectionsPage() {
  await requireAdmin();
  const rows = await listKnowledgeSectionsWithMeta();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge sections</h1>
          <p className="text-sm text-muted-foreground">Group articles within an app (Configuration, Dashboard, …).</p>
        </div>
        <Button asChild>
          <Link href="/admin/knowledge-sections/new">New section</Link>
        </Button>
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead className="text-right">Articles</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-muted-foreground">{r.slug}</TableCell>
                <TableCell className="text-muted-foreground">{r.parentName ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{r.articleCount}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/knowledge-sections/${r.id}`}>Edit</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  No knowledge sections yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
