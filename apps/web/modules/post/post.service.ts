import bcrypt from "bcryptjs";
import { prisma, type Prisma, PublishStatus } from "@repo/db";
import type { AdminPostListItem } from "./post.types";
import type { AutosavePostInput, PostCreateInput, PostUpdateInput } from "./post.schema";
import { appendManualRevision, getPostRevision, upsertAutosaveRevision } from "./post-revision.service";
import { slugify } from "./slug-utils";

const postWithTaxonomy = {
  postCategories: { include: { category: true } },
  postTags: { include: { tag: true } },
} as const;

type PostWithTaxonomy = Prisma.PostGetPayload<{ include: typeof postWithTaxonomy }>;

function prismaErrorMeta(e: unknown): { code?: string; column?: string } {
  if (typeof e !== "object" || e === null) return {};
  const code = "code" in e && typeof (e as { code: unknown }).code === "string" ? (e as { code: string }).code : undefined;
  const meta = "meta" in e ? (e as { meta?: unknown }).meta : undefined;
  const column =
    typeof meta === "object" &&
    meta !== null &&
    "column" in meta &&
    typeof (meta as { column: unknown }).column === "string"
      ? (meta as { column: string }).column
      : undefined;
  return { code, column };
}

function isSchemaBehindPrisma(e: unknown): boolean {
  const { code } = prismaErrorMeta(e);
  return code === "P2021" || code === "P2022";
}

function isMissingCategoryParentIdColumn(e: unknown): boolean {
  const { code, column } = prismaErrorMeta(e);
  return code === "P2022" && Boolean(column?.includes("parentId"));
}

async function findPostByIdWithTaxonomy(id: string): Promise<PostWithTaxonomy | null> {
  try {
    return await prisma.post.findUnique({
      where: { id },
      include: postWithTaxonomy,
    });
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) return null;
    return { ...post, postCategories: [], postTags: [] } as PostWithTaxonomy;
  }
}

async function findPostByIdWithTaxonomyOrThrow(id: string): Promise<PostWithTaxonomy> {
  const post = await findPostByIdWithTaxonomy(id);
  if (!post) throw new Error("Post not found");
  return post;
}

export async function listAdminPosts(): Promise<AdminPostListItem[]> {
  return prisma.post.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      updatedAt: true,
      publishedAt: true,
    },
  });
}

/** WordPress-style: `base`, then `base-2`, `base-3`, … */
export async function ensureUniquePostSlug(baseSlug: string, excludePostId?: string): Promise<string> {
  const base = slugify(baseSlug) || "post";
  const whereOther = (slug: string) =>
    excludePostId
      ? { slug, NOT: { id: excludePostId } }
      : { slug };

  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.post.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export async function getPostById(id: string) {
  return findPostByIdWithTaxonomy(id);
}

export type AdminCategoryRow = { id: string; name: string; slug: string; parentId: string | null };

export async function listCategoriesForAdmin(): Promise<AdminCategoryRow[]> {
  try {
    return await prisma.category.findMany({
      orderBy: [{ name: "asc" }],
      select: { id: true, name: true, slug: true, parentId: true },
    });
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    const rows = await prisma.category.findMany({
      orderBy: [{ name: "asc" }],
      select: { id: true, name: true, slug: true },
    });
    return rows.map((r) => ({ ...r, parentId: null }));
  }
}

export type PopularTagRow = { id: string; name: string; slug: string; count: number };

export async function listPopularTags(limit = 12): Promise<PopularTagRow[]> {
  try {
    const rows = await prisma.postTag.groupBy({
      by: ["tagId"],
      _count: { tagId: true },
      orderBy: { _count: { tagId: "desc" } },
      take: limit,
    });
    const ids = rows.map((r) => r.tagId);
    if (ids.length === 0) return [];
    const tags = await prisma.tag.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, slug: true },
    });
    const byId = new Map(tags.map((t) => [t.id, t]));
    return rows
      .map((r) => {
        const t = byId.get(r.tagId);
        if (!t) return null;
        return { ...t, count: r._count.tagId };
      })
      .filter((x): x is PopularTagRow => x !== null);
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
    return [];
  }
}

async function setPostCategories(postId: string, categoryIds: string[]) {
  try {
    const unique = [...new Set(categoryIds.filter(Boolean))];
    await prisma.postCategory.deleteMany({ where: { postId } });
    if (unique.length === 0) return;
    await prisma.postCategory.createMany({
      data: unique.map((categoryId) => ({ postId, categoryId })),
    });
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
  }
}

async function setPostTags(postId: string, tagLabels: string[]) {
  try {
    const labels = [...new Set(tagLabels.map((t) => t.trim()).filter(Boolean))];
    await prisma.postTag.deleteMany({ where: { postId } });
    if (labels.length === 0) return;

    const tagIds: string[] = [];
    for (const name of labels) {
      const slug = slugify(name);
      const tag = await prisma.tag.upsert({
        where: { slug },
        create: { name, slug },
        update: { name },
      });
      tagIds.push(tag.id);
    }

    await prisma.postTag.createMany({
      data: tagIds.map((tagId) => ({ postId, tagId })),
    });
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
  }
}

function initialPublishedAtForCreate(status: PublishStatus): Date | null | undefined {
  if (status === PublishStatus.PUBLISHED) return new Date();
  if (status === PublishStatus.SCHEDULED) return null;
  if (
    status === PublishStatus.DRAFT ||
    status === PublishStatus.PENDING ||
    status === PublishStatus.PRIVATE ||
    status === PublishStatus.ARCHIVED
  ) {
    return null;
  }
  return undefined;
}

export async function createPost(data: PostCreateInput, authorId?: string | null) {
  if (data.passwordProtected && !data.visibilityPassword?.trim()) {
    throw new Error("Enter a password or turn off password protection.");
  }
  const publishedAt = initialPublishedAtForCreate(data.status);
  const uniqueSlug = await ensureUniquePostSlug(data.slug);

  let visibilityPasswordHash: string | null | undefined;
  if (data.passwordProtected) {
    const plain = data.visibilityPassword!.trim();
    visibilityPasswordHash = await bcrypt.hash(plain, 10);
  }

  const post = await prisma.post.create({
    data: {
      title: data.title,
      slug: uniqueSlug,
      excerpt: data.excerpt,
      contentHtml: data.contentHtml,
      contentJson: data.contentJson as Prisma.InputJsonValue | undefined,
      status: data.status,
      publishedAt: publishedAt ?? undefined,
      scheduledPublishAt:
        data.status === PublishStatus.SCHEDULED ? (data.scheduledPublishAt ?? null) : null,
      isSticky: data.isSticky ?? false,
      visibilityPasswordHash: visibilityPasswordHash ?? undefined,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
      featuredImageUrl: data.featuredImageUrl?.trim() || undefined,
      authorId: authorId ?? undefined,
    },
  });

  await setPostCategories(post.id, data.categoryIds ?? []);
  await setPostTags(post.id, data.tags ?? []);

  return findPostByIdWithTaxonomyOrThrow(post.id);
}

export async function updatePost(input: PostUpdateInput, authorId?: string | null) {
  const { id, ...rest } = input;
  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Post not found");
  }

  let resolvedSlug = existing.slug;
  if (rest.slug !== undefined && rest.slug !== existing.slug) {
    resolvedSlug = await ensureUniquePostSlug(rest.slug, id);
  }

  if (rest.passwordProtected === true) {
    const plain = rest.visibilityPassword?.trim();
    if (!plain && !existing.visibilityPasswordHash) {
      throw new Error("Set a password for password-protected posts.");
    }
  }

  const data: Prisma.PostUpdateInput = {};
  if (rest.title !== undefined) data.title = rest.title;
  if (rest.slug !== undefined) data.slug = resolvedSlug;
  if (rest.excerpt !== undefined) data.excerpt = rest.excerpt;
  if (rest.contentHtml !== undefined) data.contentHtml = rest.contentHtml;
  if (rest.contentJson !== undefined) data.contentJson = rest.contentJson as Prisma.InputJsonValue;
  if (rest.isSticky !== undefined) data.isSticky = rest.isSticky;
  if (rest.passwordProtected === false) {
    data.visibilityPasswordHash = null;
  } else if (rest.passwordProtected === true) {
    const plain = rest.visibilityPassword?.trim();
    if (plain) {
      data.visibilityPasswordHash = await bcrypt.hash(plain, 10);
    }
  }

  if (rest.status !== undefined) {
    data.status = rest.status;
    if (rest.status === PublishStatus.SCHEDULED) {
      data.publishedAt = null;
      if (rest.scheduledPublishAt !== undefined) {
        data.scheduledPublishAt = rest.scheduledPublishAt;
      }
    } else {
      data.scheduledPublishAt = null;
      if (rest.status === PublishStatus.PUBLISHED && !existing.publishedAt) {
        data.publishedAt = new Date();
      }
    }
  } else if (rest.scheduledPublishAt !== undefined) {
    data.scheduledPublishAt = rest.scheduledPublishAt;
  }

  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;
  if (rest.featuredImageUrl !== undefined) {
    data.featuredImageUrl = rest.featuredImageUrl?.trim() || null;
  }

  if (authorId) {
    const userExists = await prisma.user.findUnique({ where: { id: authorId }, select: { id: true } });
    if (userExists) {
      data.author = { connect: { id: authorId } };
    }
  }

  const updated = await prisma.post.update({
    where: { id },
    data,
  });

  if (rest.categoryIds !== undefined) {
    await setPostCategories(id, rest.categoryIds);
  }
  if (rest.tags !== undefined) {
    await setPostTags(id, rest.tags);
  }

  const full = await findPostByIdWithTaxonomyOrThrow(updated.id);
  await appendManualRevision({
    postId: id,
    userId: authorId,
    title: full.title,
    excerpt: full.excerpt,
    contentHtml: full.contentHtml,
    contentJson: full.contentJson as Prisma.InputJsonValue | undefined,
  });

  return full;
}

export async function autosavePostContent(input: AutosavePostInput, userId: string) {
  const existing = await prisma.post.findUnique({ where: { id: input.postId } });
  if (!existing) throw new Error("Post not found");
  await prisma.post.update({
    where: { id: input.postId },
    data: {
      title: input.title,
      excerpt: input.excerpt ?? undefined,
      contentHtml: input.contentHtml ?? undefined,
      contentJson: input.contentJson === undefined ? undefined : (input.contentJson as Prisma.InputJsonValue),
    },
  });
  await upsertAutosaveRevision({
    postId: input.postId,
    userId,
    title: input.title,
    excerpt: input.excerpt,
    contentHtml: input.contentHtml,
    contentJson: input.contentJson === undefined ? undefined : (input.contentJson as Prisma.InputJsonValue),
  });
}

export async function applyPostRevisionSnapshot(postId: string, revisionId: string, userId: string | null) {
  const rev = await getPostRevision(postId, revisionId);
  if (!rev) throw new Error("Revision not found");
  await prisma.post.update({
    where: { id: postId },
    data: {
      title: rev.title,
      excerpt: rev.excerpt,
      contentHtml: rev.contentHtml,
      contentJson: rev.contentJson as Prisma.InputJsonValue | undefined,
    },
  });
  const full = await findPostByIdWithTaxonomyOrThrow(postId);
  await appendManualRevision({
    postId,
    userId,
    title: full.title,
    excerpt: full.excerpt,
    contentHtml: full.contentHtml,
    contentJson: full.contentJson as Prisma.InputJsonValue | undefined,
  });
  return full;
}

export async function deletePost(id: string) {
  await prisma.post.delete({ where: { id } });
}

export async function patchPostAi(id: string, ai: Prisma.InputJsonValue) {
  return prisma.post.update({
    where: { id },
    data: { ai },
  });
}

export async function patchPostSeo(id: string, seo: Prisma.InputJsonValue) {
  return prisma.post.update({
    where: { id },
    data: { seo },
  });
}
