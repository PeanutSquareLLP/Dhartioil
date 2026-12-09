"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { deleteCategoriesAction } from "./taxonomy.actions";
import { publishCategoryCatalogChange, useLiveCategoryCatalog } from "./use-live-category-catalog";
import type { AdminCategoryListRow } from "./taxonomy.service";

export type CategoryListRow = AdminCategoryListRow;

type Props = { rows: CategoryListRow[] };

export function CategoriesTable({ rows: initialRows }: Props) {
  const { categories: rows, refresh, replaceCategories } = useLiveCategoryCatalog(initialRows);
  const [pending, setPending] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const rowIds = useMemo(() => rows.map((row) => row.id), [rows]);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  useEffect(() => {
    const liveIds = new Set(rowIds);
    setSelectedIds((current) => {
      const next = current.filter((id) => liveIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [rowIds]);
  const allSelected = rowIds.length > 0 && rowIds.every((id) => selected.has(id));
  const someSelected = rowIds.some((id) => selected.has(id)) && !allSelected;

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return [...next];
    });
  };

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? rowIds : []);
  };

  const deleteSelected = () => {
    const count = selectedIds.length;
    if (count === 0) return;
    const label = count === 1 ? "this category" : `${count} categories`;
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    const removing = new Set(selectedIds);
    const previous = rows;
    replaceCategories(rows.filter((row) => !removing.has(row.id)));
    setSelectedIds([]);
    setPending(true);
    void (async () => {
      const result = await runWithAdminToast(
        { success: count === 1 ? "Category deleted" : `${count} categories deleted` },
        () => deleteCategoriesAction([...removing]),
      );
      setPending(false);
      if (result === undefined) {
        replaceCategories(previous);
        return;
      }
      publishCategoryCatalogChange();
      refresh();
    })();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>
          <p className="text-sm text-muted-foreground">Organize posts; used by blog runners and post editor.</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length > 0 ? (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="h-9 w-9"
              disabled={pending}
              aria-label={`Delete ${selectedIds.length} selected`}
              title={`Delete ${selectedIds.length} selected`}
              onClick={deleteSelected}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/admin/categories/new">New category</Link>
          </Button>
        </div>
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 pr-0">
                <input
                  type="checkbox"
                  className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  onChange={(e) => toggleAll(e.target.checked)}
                  disabled={pending || rows.length === 0}
                  aria-label="Select all categories"
                />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead className="text-right">Posts</TableHead>
              <TableHead className="text-right">Subcats</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const isSelected = selected.has(row.id);
              return (
                <TableRow key={row.id} className={isSelected ? "bg-muted/40" : undefined}>
                  <TableCell className="pr-0">
                    <input
                      type="checkbox"
                      className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
                      checked={isSelected}
                      onChange={(e) => toggleRow(row.id, e.target.checked)}
                      disabled={pending}
                      aria-label={`Select ${row.name}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">{row.slug}</TableCell>
                  <TableCell className="text-muted-foreground">{row.parentName ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.postCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.childCount}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/admin/categories/${row.id}`}>Edit</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  No categories yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
