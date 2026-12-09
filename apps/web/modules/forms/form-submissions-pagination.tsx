"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  buildFormSubmissionsListHref,
  DEFAULT_PAGE_SIZE,
  getFormSubmissionsPageRange,
  type FormSubmissionsListQuery,
} from "./form-submissions-utils";

type Props = {
  query: FormSubmissionsListQuery;
  total: number;
};

function getVisiblePages(current: number, totalPages: number): number[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, current, current - 1, current + 1]);
  return [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
}

export function FormSubmissionsPagination({ query, total }: Props) {
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
  const requestedPage = query.page ?? 1;
  const { from, to, totalPages } = getFormSubmissionsPageRange({
    page: requestedPage,
    pageSize,
    total,
  });
  const page = Math.min(requestedPage, totalPages);

  if (total === 0) return null;

  const visiblePages = getVisiblePages(page, totalPages);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing {from}–{to} of {total} submission{total === 1 ? "" : "s"} ({DEFAULT_PAGE_SIZE} per page)
      </p>

      {totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-center gap-1" aria-label="Form submissions pagination">
          {page <= 1 ? (
            <Button size="sm" variant="outline" disabled>
              Previous
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link href={buildFormSubmissionsListHref(query, page - 1)}>Previous</Link>
            </Button>
          )}

          {visiblePages.map((pageNumber, index) => {
            const prev = visiblePages[index - 1];
            const showEllipsis = prev !== undefined && pageNumber - prev > 1;

            return (
              <span key={pageNumber} className="flex items-center gap-1">
                {showEllipsis ? <span className="px-1 text-sm text-muted-foreground">…</span> : null}
                {pageNumber === page ? (
                  <Button size="sm" variant="default" disabled aria-current="page">
                    {pageNumber}
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link href={buildFormSubmissionsListHref(query, pageNumber)}>{pageNumber}</Link>
                  </Button>
                )}
              </span>
            );
          })}

          {page >= totalPages ? (
            <Button size="sm" variant="outline" disabled>
              Next
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link href={buildFormSubmissionsListHref(query, page + 1)}>Next</Link>
            </Button>
          )}
        </nav>
      ) : null}
    </div>
  );
}
