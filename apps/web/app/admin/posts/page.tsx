import Link from "next/link";
import type { Prisma } from "@repo/db";
import { prisma } from "@repo/db";
import { AdminPostsTable, type AdminPostListRow } from "@/modules/post/admin-posts-table";
import { siteHostFromEnv, type AdminPostsListQuery } from "@/modules/post/admin-posts-utils";
import { Button } from "@/components/ui/button";

type Search = Record<string, string | string[] | undefined>;

function pick(sp: Search, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

type PageProps = {
  searchParams?: Promise<Search>;
};

export default async function AdminPostsPage(props: PageProps) {
  const raw = (await props.searchParams) ?? {};
  const query: AdminPostsListQuery = {
    sort: pick(raw, "sort"),
    category: pick(raw, "category"),
    tag: pick(raw, "tag"),
    author: pick(raw, "author"),
  };

  const where: Prisma.PostWhereInput = {};
  if (query.category) {
    where.postCategories = { some: { category: { slug: query.category } } };
  }
  if (query.tag) {
    where.postTags = { some: { tag: { slug: query.tag } } };
  }
  if (query.author) {
    where.authorId = query.author;
  }

  const sort = query.sort ?? "date_desc";
  let orderBy: Prisma.PostOrderByWithRelationInput = { updatedAt: "desc" };
  if (sort === "title_asc") orderBy = { title: "asc" };
  else if (sort === "title_desc") orderBy = { title: "desc" };
  else if (sort === "date_asc") orderBy = { updatedAt: "asc" };
  else if (sort === "date_desc") orderBy = { updatedAt: "desc" };
  else if (sort === "ad_asc") orderBy = { createdAt: "asc" };
  else if (sort === "ad_desc") orderBy = { createdAt: "desc" };

  const include = {
    author: { select: { id: true, name: true, email: true } },
    postCategories: { include: { category: { select: { id: true, name: true, slug: true } } } },
    postTags: { include: { tag: { select: { name: true, slug: true } } } },
  } as const;

  let posts: AdminPostListRow[];
  try {
    posts = await prisma.post.findMany({
      where,
      orderBy,
      include,
    });
  } catch (e: unknown) {
    const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
    if (code !== "P2021" && code !== "P2022") throw e;
    const rows = await prisma.post.findMany({
      where,
      orderBy,
      include: { author: { select: { id: true, name: true, email: true } } },
    });
    posts = rows.map((r) => ({ ...r, postCategories: [], postTags: [] })) as AdminPostListRow[];
  }

  const siteHost = siteHostFromEnv();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Posts</h1>
          <p className="text-sm text-muted-foreground">Create and edit blog posts.</p>
        </div>
        <Button asChild>
          <Link href="/admin/posts/new">New post</Link>
        </Button>
      </div>
      <AdminPostsTable posts={posts} query={query} siteHost={siteHost} />
    </div>
  );
}
