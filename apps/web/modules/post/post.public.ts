import { unstable_cache } from "next/cache";
import { prisma, PublishStatus, type Prisma } from "@repo/db";

const publishedPostInclude = {
  postCategories: { include: { category: true } },
  postTags: { include: { tag: true } },
  author: { select: { name: true, image: true } },
  translations: true,
} as const;

type PublishedPostWithTaxonomy = Prisma.PostGetPayload<{ include: typeof publishedPostInclude }>;

function isSchemaBehindPrisma(e: unknown): boolean {
  if (typeof e !== "object" || e === null || !("code" in e)) return false;
  const code = (e as { code: unknown }).code;
  return code === "P2021" || code === "P2022";
}

/** Flip due scheduled posts to published (lazy publish, no cron). */
export async function promoteDueScheduledPosts(): Promise<void> {
  const now = new Date();
  try {
    const due = await prisma.post.findMany({
      where: {
        status: PublishStatus.SCHEDULED,
        scheduledPublishAt: { lte: now },
      },
      select: { id: true, scheduledPublishAt: true },
    });
    for (const p of due) {
      await prisma.post.update({
        where: { id: p.id },
        data: {
          status: PublishStatus.PUBLISHED,
          publishedAt: p.scheduledPublishAt ?? now,
          scheduledPublishAt: null,
        },
      });
    }
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
  }
}

async function findPublishedPostBySlug(slug: string): Promise<PublishedPostWithTaxonomy | null> {
  await promoteDueScheduledPosts();
  try {
    return await prisma.post.findFirst({
      where: { slug, status: PublishStatus.PUBLISHED },
      include: publishedPostInclude,
    });
  } catch (e) {
    if (!isSchemaBehindPrisma(e)) throw e;
    const post = await prisma.post.findFirst({
      where: { slug, status: PublishStatus.PUBLISHED },
      include: { author: { select: { name: true, image: true } } },
    });
    if (!post) return null;
    return { ...post, postCategories: [], postTags: [], translations: [] } as PublishedPostWithTaxonomy;
  }
}

export const getPublishedPosts = unstable_cache(
  async () => {
    await promoteDueScheduledPosts();
    try {
      return await prisma.post.findMany({
        where: { status: PublishStatus.PUBLISHED },
        orderBy: [{ isSticky: "desc" }, { publishedAt: "desc" }, { updatedAt: "desc" }],
        include: publishedPostInclude,
      });
    } catch (e) {
      if (!isSchemaBehindPrisma(e)) throw e;
      const posts = await prisma.post.findMany({
        where: { status: PublishStatus.PUBLISHED },
        orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
        include: {
          author: { select: { name: true, image: true } },
        },
      });
      return posts.map(post => ({
        ...post,
        postCategories: [],
        postTags: [],
        translations: [],
      })) as PublishedPostWithTaxonomy[];
    }
  },
  ["cms-published-posts"],
  { tags: ["posts"], revalidate: 60 },
);

/** Not cached: varies per viewer (password-protected posts) and respects lazy scheduled publish. */
export function getPublishedPostBySlug(slug: string) {
  return findPublishedPostBySlug(slug);
}
