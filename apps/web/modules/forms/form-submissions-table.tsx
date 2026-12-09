"use client";

import Link from "next/link";
import { FormSubmissionStatus } from "@repo/db";
import { Trash2 } from "lucide-react";
import { useCallback, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deleteSubmissionAction,
  deleteSubmissionsBulkAction,
  setSubmissionStatusAction,
} from "./submissions-admin-actions";
import { formatFormSubmissionDate } from "./form-submissions-utils";

export type FormSubmissionRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  selectedOptions: string;
  formType: string;
  status: FormSubmissionStatus;
  createdAt: string;
};

type Props = {
  rows: FormSubmissionRow[];
  /** 1-based current page (for serial numbers across pagination). */
  page: number;
  pageSize: number;
};

function SelectionCheckbox({
  checked,
  indeterminate,
  onChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <input
      type="checkbox"
      role="checkbox"
      className="size-4 rounded border-input accent-primary"
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = Boolean(indeterminate);
      }}
      onChange={onChange}
      disabled={disabled}
      aria-label={ariaLabel}
    />
  );
}

export function FormSubmissionsTable({ rows, page, pageSize }: Props) {
  const rowOffset = (Math.max(1, page) - 1) * pageSize;
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const pageIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const selectedCount = selectedIds.size;

  const allPageSelected = rows.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id)) && !allPageSelected;

  const toggleRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAllOnPage = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  }, [allPageSelected, pageIds]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  function toggleStatus(id: string, current: FormSubmissionStatus) {
    const next = current === "UNREAD" ? FormSubmissionStatus.READ : FormSubmissionStatus.UNREAD;
    startTransition(async () => {
      try {
        await setSubmissionStatusAction(id, next);
        toast.success(next === "READ" ? "Marked as read" : "Marked as unread");
      } catch {
        toast.error("Failed to update status");
      }
    });
  }

  function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete submission from ${name}?`)) return;
    startTransition(async () => {
      try {
        await deleteSubmissionAction(id);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        toast.success("Submission deleted");
      } catch {
        toast.error("Failed to delete");
      }
    });
  }

  function handleBulkDeleteConfirm() {
    const ids = [...selectedIds];
    startTransition(async () => {
      try {
        const { deleted } = await deleteSubmissionsBulkAction(ids);
        setSelectedIds(new Set());
        setBulkDeleteOpen(false);
        toast.success(
          deleted === 1 ? "1 submission deleted" : `${deleted} submissions deleted`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to delete submissions";
        toast.error(message);
      }
    });
  }

  return (
    <div className="space-y-3">
      {selectedCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2">
          <p className="text-sm font-medium tabular-nums">
            {selectedCount} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={clearSelection}>
              Clear selection
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => setBulkDeleteOpen(true)}
            >
              <Trash2 className="mr-1.5 size-4" aria-hidden />
              Delete selected
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 pr-0">
                <SelectionCheckbox
                  checked={allPageSelected}
                  indeterminate={somePageSelected}
                  onChange={toggleAllOnPage}
                  disabled={pending || rows.length === 0}
                  ariaLabel="Select all on this page"
                />
              </TableHead>
              <TableHead className="w-12 text-center">#</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="min-w-[160px]">Selected options</TableHead>
              <TableHead>Submission date</TableHead>
              <TableHead>Form type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, index) => {
              const isSelected = selectedIds.has(r.id);
              return (
                <TableRow key={r.id} className={isSelected ? "bg-muted/40" : undefined}>
                  <TableCell className="pr-0">
                    <SelectionCheckbox
                      checked={isSelected}
                      onChange={() => toggleRow(r.id)}
                      disabled={pending}
                      ariaLabel={`Select submission from ${r.name}`}
                    />
                  </TableCell>
                  <TableCell className="text-center text-sm tabular-nums text-muted-foreground">
                    {rowOffset + index + 1}
                  </TableCell>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.email}</TableCell>
                  <TableCell>{r.phone}</TableCell>
                  <TableCell className="max-w-[220px] truncate text-sm text-muted-foreground" title={r.selectedOptions}>
                    {r.selectedOptions}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatFormSubmissionDate(r.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="whitespace-nowrap font-normal">
                      {r.formType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={r.status === "UNREAD" ? "default" : "outline"}>{r.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/admin/form-submissions/${r.id}`}>View</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => toggleStatus(r.id, r.status)}
                      >
                        {r.status === "UNREAD" ? "Read" : "Unread"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        disabled={pending}
                        onClick={() => handleDelete(r.id, r.name)}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  No submissions match your filters.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Delete {selectedCount} submission{selectedCount === 1 ? "" : "s"}?
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              This action cannot be undone. You are about to permanently delete{" "}
              {selectedCount === 1 ? "this form submission" : `${selectedCount} form submissions`}.
            </p>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setBulkDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={handleBulkDeleteConfirm}
            >
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
