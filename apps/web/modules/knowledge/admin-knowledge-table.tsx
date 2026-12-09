"use client";

import Link from "next/link";
import { useTransition } from "react";
import { PublishStatus } from "@repo/db";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { deleteKnowledgeArticleAction } from "./knowledge.actions";
import type { AdminKnowledgeArticleListRow } from "./knowledge.service";

type Props = {
  rows: AdminKnowledgeArticleListRow[];
};

function statusLabel(status: PublishStatus) {
  switch (status) {
    case PublishStatus.PUBLISHED:
      return "Published";
    case PublishStatus.DRAFT:
      return "Draft";
    case PublishStatus.ARCHIVED:
      return "Archived";
    default:
      return status;
  }
}

export function AdminKnowledgeTable({ rows }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Slug</TableHead>
            <TableHead>App</TableHead>
            <TableHead>Section</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">
                <Link href={`/admin/knowledge/${r.id}`} className="hover:underline">
                  {r.title}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{r.slug}</TableCell>
              <TableCell className="text-muted-foreground">{r.primaryAppName ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground">{r.primarySectionName ?? "—"}</TableCell>
              <TableCell>{statusLabel(r.status)}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/knowledge/${r.id}`}>Edit</Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    className="text-destructive"
                    onClick={() => {
                      startTransition(async () => {
                        await runWithAdminToast({ success: "Article deleted" }, () =>
                          deleteKnowledgeArticleAction(r.id),
                        );
                      });
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                No knowledge articles yet.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </div>
  );
}
