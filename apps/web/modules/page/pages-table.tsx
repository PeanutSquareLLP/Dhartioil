"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { deletePagesAction } from "./page.actions";

export type AdminPageRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  updatedAtLabel: string;
};

type Props = {
  rows: AdminPageRow[];
};

export function PagesTable({ rows }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [pending, startTransition] = useTransition();

  const rowIds = rows.map((r) => r.id);
  const selectedInView = rowIds.filter((id) => selected.has(id));
  const allSelected = rowIds.length > 0 && selectedInView.length === rowIds.length;
  const someSelected = selectedInView.length > 0 && !allSelected;

  const toggleAll = () => {
    setSelected((prev) => {
      if (allSelected) {
        const next = new Set(prev);
        for (const id of rowIds) next.delete(id);
        return next;
      }
      const next = new Set(prev);
      for (const id of rowIds) next.add(id);
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = () => {
    if (selectedInView.length === 0) return;
    const count = selectedInView.length;
    if (!window.confirm(`Delete ${count} selected ${count === 1 ? "page" : "pages"}? This cannot be undone.`)) {
      return;
    }
    startTransition(async () => {
      const r = await runWithAdminToast(
        { success: `Deleted ${count} ${count === 1 ? "page" : "pages"}` },
        () => deletePagesAction(selectedInView),
      );
      if (r !== undefined) {
        setSelected(new Set());
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-3">
      {selectedInView.length > 0 ? (
        <div className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-2.5">
          <span className="text-sm font-medium">
            {selectedInView.length} {selectedInView.length === 1 ? "page" : "pages"} selected
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={handleDeleteSelected}>
              Delete selected ({selectedInView.length})
            </Button>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  aria-label="Select all pages"
                  className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  disabled={rows.length === 0 || pending}
                  onChange={toggleAll}
                />
              </TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.title}`}
                    className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
                    checked={selected.has(r.id)}
                    disabled={pending}
                    onChange={() => toggleRow(r.id)}
                  />
                </TableCell>
                <TableCell className="font-medium">{r.title}</TableCell>
                <TableCell className="text-muted-foreground">{r.slug}</TableCell>
                <TableCell>
                  <Badge variant="outline">{r.status}</Badge>
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">{r.updatedAtLabel}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/pages/${r.id}`}>Edit</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No pages yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
