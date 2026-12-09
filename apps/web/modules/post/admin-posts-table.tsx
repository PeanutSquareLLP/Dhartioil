"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Prisma } from "@repo/db";
import { PublishStatus } from "@repo/db";
import {
  computeSeoScore,
  countExternalLinks,
  countInternalLinks,
  parseSeoDocument,
} from "@repo/seo-workbench";
import { ArrowUpDown, ExternalLink, Globe, Link2, Pencil, Trash2 } from "lucide-react";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { AdminPostTrashButton } from "./admin-post-trash-button";
import { deletePostsAction } from "./post.actions";
import {
  buildListQs,
  countSpecialLinks,
  formatWpStyleDateTime,
  schemaTypesSummary,
  type AdminPostsListQuery,
} from "./admin-posts-utils";
import { badgeVariants } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AdminPostListRow = Prisma.PostGetPayload<{
  include: {
    author: { select: { id: true; name: true; email: true } };
    postCategories: { include: { category: { select: { id: true; name: true; slug: true } } } };
    postTags: { include: { tag: { select: { name: true; slug: true } } } };
  };
}>;

type Props = {
  posts: AdminPostListRow[];
  query: AdminPostsListQuery;
  siteHost?: string;
};

function asDate(d: Date | string): Date {
  return d instanceof Date ? d : new Date(d);
}

function nonPublishedLabel(status: PublishStatus): string | null {
  switch (status) {
    case PublishStatus.PUBLISHED:
      return null;
    case PublishStatus.DRAFT:
      return "Draft";
    case PublishStatus.PENDING:
      return "Pending";
    case PublishStatus.PRIVATE:
      return "Private";
    case PublishStatus.SCHEDULED:
      return "Scheduled";
    case PublishStatus.ARCHIVED:
      return "Archived";
    default:
      return "Draft";
  }
}

function dateColumnLabel(status: PublishStatus): string {
  return status === PublishStatus.PUBLISHED ? "Published" : "Last Modified";
}

function SeoScoreBadge({ score, hasFocusKeyword }: { score: number; hasFocusKeyword: boolean }) {
  if (!hasFocusKeyword) {
    return (
      <span className="inline-flex rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        N/A
      </span>
    );
  }
  const tier =
    score >= 80 ?
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
    : score >= 60 ?
      "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100"
    : "border-orange-500/40 bg-orange-500/10 text-orange-950 dark:text-orange-100";
  return (
    <span className={cn("inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold", tier)}>
      {score} / 100
    </span>
  );
}

export function AdminPostsTable({ posts, query, siteHost }: Props) {
  const sort = query.sort ?? "date_desc";
  const router = useRouter();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(posts.map((p) => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
    }
  };

  const isAllSelected = posts.length > 0 && selectedIds.length === posts.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < posts.length;

  const handleBulkDelete = async () => {
    if (!window.confirm(`Permanently delete the ${selectedIds.length} selected posts? This cannot be undone.`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const r = await runWithAdminToast(
        { success: `${selectedIds.length} posts deleted` },
        () => deletePostsAction(selectedIds)
      );
      if (r !== undefined) {
        setSelectedIds([]);
        router.refresh();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const sortTitleHref = `/admin/posts${buildListQs(query, { sort: sort === "title_asc" ? "title_desc" : "title_asc" })}`;
  const sortDateHref = `/admin/posts${buildListQs(query, { sort: sort === "date_asc" ? "date_desc" : "date_asc" })}`;
  const sortAdHref = `/admin/posts${buildListQs(query, { sort: sort === "ad_asc" ? "ad_desc" : "ad_asc" })}`;

  return (
    <div className="space-y-3">
      {(query.category || query.tag || query.author) && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Active filters:</span>
          {query.category ? (
            <Link
              href={`/admin/posts${buildListQs(query, { category: "" })}`}
              className={cn(badgeVariants({ variant: "secondary" }), "hover:bg-secondary/80")}
            >
              Category: {query.category} ×
            </Link>
          ) : null}
          {query.tag ? (
            <Link
              href={`/admin/posts${buildListQs(query, { tag: "" })}`}
              className={cn(badgeVariants({ variant: "secondary" }), "hover:bg-secondary/80")}
            >
              Tag: {query.tag} ×
            </Link>
          ) : null}
          {query.author ? (
            <Link
              href={`/admin/posts${buildListQs(query, { author: "" })}`}
              className={cn(badgeVariants({ variant: "secondary" }), "hover:bg-secondary/80")}
            >
              Author ×
            </Link>
          ) : null}
          <Link href="/admin/posts" className="text-primary underline-offset-4 hover:underline">
            Clear all
          </Link>
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-destructive">{selectedIds.length} posts selected</span>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleBulkDelete}
            disabled={isDeleting}
            className="flex items-center gap-1.5"
          >
            <Trash2 className="h-4 w-4" />
            {isDeleting ? "Deleting..." : "Delete Selected"}
          </Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table className="min-w-[1080px] text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 pr-0">
                <span className="sr-only">Select</span>
                <input
                  type="checkbox"
                  className="rounded border-input h-4 w-4 accent-primary cursor-pointer"
                  checked={isAllSelected}
                  ref={(el) => {
                    if (el) {
                      el.indeterminate = isSomeSelected;
                    }
                  }}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  aria-label="Select all posts"
                />
              </TableHead>
              <TableHead className="min-w-[220px]">
                <Link href={sortTitleHref} className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary">
                  Title
                  <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </Link>
              </TableHead>
              <TableHead className="whitespace-nowrap">Author</TableHead>
              <TableHead className="min-w-[140px]">Categories</TableHead>
              <TableHead className="min-w-[120px]">Tags</TableHead>
              <TableHead className="whitespace-nowrap">
                <Link href={sortDateHref} className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary">
                  Date
                  <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </Link>
              </TableHead>
              <TableHead className="whitespace-nowrap text-muted-foreground">
                <Link href={sortAdHref} className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary">
                  Ad injection
                  <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </Link>
              </TableHead>
              <TableHead className="min-w-[200px]">
                <span className="inline-flex items-center gap-1 font-medium">
                  SEO Details
                  <Pencil className="h-3.5 w-3.5 text-primary" aria-hidden />
                </span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {posts.map((p) => {
              const seo = parseSeoDocument(p.seo);
              const fk = seo.focusKeyword?.trim() ?? "";
              const html = p.contentHtml ?? "";
              const score = computeSeoScore({
                title: p.title,
                slug: p.slug,
                excerpt: p.excerpt ?? undefined,
                contentHtml: html,
                seo,
                siteHost,
                featuredImageUrl: p.featuredImageUrl,
              });
              const internal = countInternalLinks(html, siteHost);
              const external = countExternalLinks(html, siteHost);
              const special = countSpecialLinks(html);
              const schemaLine = schemaTypesSummary(p.schema);
              const draftSuffix = nonPublishedLabel(p.status);
              const displayTitle = p.title.trim() || "(no title)";
              const authorName = p.author?.name?.trim() || p.author?.email?.trim() || "—";
              const authorHref = p.author ? `/admin/posts${buildListQs(query, { author: p.author.id })}` : undefined;

              return (
                <TableRow key={p.id} className="align-top">
                  <TableCell className="pr-0">
                    <input
                      type="checkbox"
                      className="rounded border-input h-4 w-4 accent-primary cursor-pointer"
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) => handleSelectRow(p.id, e.target.checked)}
                      aria-label={`Select post: ${displayTitle}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div>
                        <Link href={`/admin/posts/${p.id}`} className="font-medium text-primary hover:underline">
                          {displayTitle}
                        </Link>
                        {draftSuffix ? (
                          <span className="font-semibold text-foreground">
                            {" "}
                            — {draftSuffix}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs">
                        <Link href={`/admin/posts/${p.id}`} className="text-primary hover:underline">
                          Edit
                        </Link>
                        <span className="text-muted-foreground">|</span>
                        <Link href={`/admin/posts/${p.id}`} className="text-primary hover:underline">
                          Quick Edit
                        </Link>
                        <span className="text-muted-foreground">|</span>
                        <AdminPostTrashButton postId={p.id} title={p.title} />
                        {p.status === PublishStatus.PUBLISHED ? (
                          <>
                            <span className="text-muted-foreground">|</span>
                            <Link href={`/blog/${p.slug}`} className="text-primary hover:underline" target="_blank" rel="noreferrer">
                              Preview
                            </Link>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {authorHref ?
                      <Link href={authorHref} className="text-primary hover:underline">
                        {authorName}
                      </Link>
                    : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-xs leading-relaxed">
                    {p.postCategories.length ?
                      p.postCategories.map((pc, i) => (
                        <span key={pc.category.id}>
                          {i > 0 ? ", " : null}
                          <Link
                            href={`/admin/posts${buildListQs(query, { category: pc.category.slug })}`}
                            className="text-primary hover:underline"
                          >
                            {pc.category.name}
                          </Link>
                        </span>
                      ))
                    : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-xs leading-relaxed">
                    {p.postTags.length ?
                      p.postTags.map((pt, i) => (
                        <span key={`${p.id}-tag-${pt.tag.slug}`}>
                          {i > 0 ? ", " : null}
                          <Link href={`/admin/posts${buildListQs(query, { tag: pt.tag.slug })}`} className="text-primary hover:underline">
                            {pt.tag.name}
                          </Link>
                        </span>
                      ))
                    : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <div className="font-medium text-foreground">{dateColumnLabel(p.status)}</div>
                    <div>
                      {formatWpStyleDateTime(
                        asDate(p.status === PublishStatus.PUBLISHED && p.publishedAt ? p.publishedAt : p.updatedAt),
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">—</TableCell>
                  <TableCell className="text-xs leading-snug">
                    <div className="mb-1">
                      <SeoScoreBadge score={score} hasFocusKeyword={Boolean(fk)} />
                    </div>
                    <div className="text-muted-foreground">
                      Keyword: {fk ? <span className="text-foreground">{fk}</span> : <span>Not Set</span>}
                    </div>
                    <div className="text-muted-foreground">
                      Schema: <span className="text-foreground">{schemaLine}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-muted-foreground">
                      <span className="inline-flex items-center gap-0.5" title="Internal links">
                        <Link2 className="h-3.5 w-3.5" aria-hidden />
                        {internal}
                      </span>
                      <span className="inline-flex items-center gap-0.5" title="External links">
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        {external}
                      </span>
                      <span className="inline-flex items-center gap-0.5" title="mailto:, tel:, and # links">
                        <Globe className="h-3.5 w-3.5" aria-hidden />
                        {special}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {posts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                  {query.category || query.tag || query.author ? "No posts match the current filters." : "No posts yet."}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
