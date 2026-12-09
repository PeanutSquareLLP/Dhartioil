import { prisma, PublishStatus, type Prisma } from "@repo/db";
import { z } from "zod";
import { postCreateSchema, postUpdateSchema } from "@/modules/post/post.schema";
import {
  createPost,
  deletePost,
  getPostById,
  updatePost,
} from "@/modules/post/post.service";

const postWithTaxonomy = {
  postCategories: { include: { category: true } },
  postTags: { include: { tag: true } },
} as const;

export function serializePost(post: NonNullable<Awaited<ReturnType<typeof getPostById>>>) {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentHtml: post.contentHtml,
    contentJson: post.contentJson,
    status: post.status,
    publishedAt: post.publishedAt,
    scheduledPublishAt: post.scheduledPublishAt,
    isSticky: post.isSticky,
    passwordProtected: Boolean(post.visibilityPasswordHash),
    featuredImageUrl: post.featuredImageUrl,
    seo: post.seo,
    schema: post.schema,
    ai: post.ai,
    authorId: post.authorId,
    categories: post.postCategories.map((pc) => ({
      id: pc.category.id,
      name: pc.category.name,
      slug: pc.category.slug,
    })),
    tags: post.postTags.map((pt) => ({
      id: pt.tag.id,
      name: pt.tag.name,
      slug: pt.tag.slug,
    })),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

const categorySlugsSchema = z.object({
  categorySlugs: z.array(z.string()).optional().default([]),
});

export function parseApiPostCreate(body: unknown) {
  const extras = categorySlugsSchema.parse(body);
  const data = postCreateSchema.parse(body);
  return { ...data, categorySlugs: extras.categorySlugs };
}

export function parseApiPostUpdate(body: unknown) {
  const extras = z
    .object({ categorySlugs: z.array(z.string()).optional() })
    .parse(body ?? {});
  const withId = postUpdateSchema.parse({
    ...(typeof body === "object" && body !== null ? body : {}),
    id: "placeholder",
  });
  const { id: _id, ...data } = withId;
  return { ...data, categorySlugs: extras.categorySlugs };
}

export type ApiPostCreateBody = ReturnType<typeof parseApiPostCreate>;
export type ApiPostUpdateBody = ReturnType<typeof parseApiPostUpdate>;

async function resolveCategoryIds(input: {
  categoryIds?: string[];
  categorySlugs?: string[];
}): Promise<string[]> {
  const ids = new Set<string>(input.categoryIds?.filter(Boolean) ?? []);
  const slugs = [...new Set((input.categorySlugs ?? []).map((s) => s.trim()).filter(Boolean))];
  if (slugs.length > 0) {
    const rows = await prisma.category.findMany({
      where: { slug: { in: slugs } },
      select: { id: true, slug: true },
    });
    const found = new Set(rows.map((r) => r.slug));
    const missing = slugs.filter((s) => !found.has(s));
    if (missing.length > 0) {
      throw new Error(`Unknown category slug(s): ${missing.join(", ")}`);
    }
    for (const r of rows) ids.add(r.id);
  }
  return [...ids];
}

export async function listPostsForApi(opts: {
  page?: number;
  limit?: number;
  status?: PublishStatus;
  q?: string;
}) {
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(100, Math.max(1, opts.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: Prisma.PostWhereInput = {};
  if (opts.status) where.status = opts.status;
  if (opts.q?.trim()) {
    const q = opts.q.trim();
    where.OR = [
      { title: { contains: q } },
      { slug: { contains: q } },
      { excerpt: { contains: q } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
      include: postWithTaxonomy,
    }),
    prisma.post.count({ where }),
  ]);

  return {
    items: rows.map((p) => serializePost(p)),
    total,
    page,
    limit,
  };
}

export async function getPostByIdOrSlug(idOrSlug: string) {
  const byId = await getPostById(idOrSlug);
  if (byId) return byId;
  return prisma.post.findUnique({
    where: { slug: idOrSlug },
    include: postWithTaxonomy,
  });
}

export async function createPostFromApi(body: ApiPostCreateBody, authorId: string) {
  const categoryIds = await resolveCategoryIds({
    categoryIds: body.categoryIds,
    categorySlugs: body.categorySlugs,
  });
  const { categorySlugs: _slugs, ...rest } = body;
  return createPost({ ...rest, categoryIds }, authorId);
}

export async function updatePostFromApi(id: string, body: ApiPostUpdateBody, authorId: string) {
  let categoryIds = body.categoryIds;
  if (body.categorySlugs !== undefined || body.categoryIds !== undefined) {
    categoryIds = await resolveCategoryIds({
      categoryIds: body.categoryIds,
      categorySlugs: body.categorySlugs,
    });
  }
  const { categorySlugs: _slugs, ...rest } = body;
  return updatePost({ id, ...rest, categoryIds }, authorId);
}

export async function deletePostFromApi(id: string) {
  await deletePost(id);
}
