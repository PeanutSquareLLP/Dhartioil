import Link from "next/link";
import { requirePermission } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listRoles } from "@/modules/rbac/rbac.service";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  await requirePermission("roles", "view");
  const rows = await listRoles();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Roles</h1>
          <p className="text-sm text-muted-foreground">
            Define module permissions. Assign one role per staff user.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/roles/new">New role</Link>
        </Button>
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="text-right">Permissions</TableHead>
              <TableHead className="text-right">Users</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">
                  {r.name}
                  {r.isSystem ? (
                    <span className="ml-2 inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      System
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="text-muted-foreground">{r.slug}</TableCell>
                <TableCell className="text-right tabular-nums">{r._count.permissions}</TableCell>
                <TableCell className="text-right tabular-nums">{r._count.users}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/roles/${r.id}`}>{r.isSystem ? "View" : "Edit"}</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  No roles yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
