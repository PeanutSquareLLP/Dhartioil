import Link from "next/link";
import { prisma } from "@repo/db";
import { Button } from "@/components/ui/button";
import { PagesTable } from "@/modules/page/pages-table";

export default async function AdminPagesPage() {
  const rows = await prisma.page.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, updatedAt: true },
  });

  return (
    <div className="space-y-4">
      <div
        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100"
        role="status"
      >
        <strong className="font-medium">Deprecated.</strong> Public marketing pages now live as static routes under{" "}
        <code className="rounded bg-background/60 px-1">app/(site)</code>. Old URLs{" "}
        <code className="rounded bg-background/60 px-1">/content-pages/:slug</code> redirect to <code className="rounded bg-background/60 px-1">/:slug</code>. This
        admin area is kept for legacy data only.
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pages</h1>
          <p className="text-sm text-muted-foreground">Legacy CMS pages (not used for the new marketing site).</p>
        </div>
        <Button asChild>
          <Link href="/admin/pages/new">New page</Link>
        </Button>
      </div>
      <PagesTable
        rows={rows.map((r) => ({
          id: r.id,
          title: r.title,
          slug: r.slug,
          status: r.status,
          updatedAtLabel: r.updatedAt.toLocaleString(),
        }))}
      />
    </div>
  );
}
