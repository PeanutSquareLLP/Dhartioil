import { prisma, PublishStatus, type Prisma } from "@repo/db";
import { slugify } from "@/modules/post/slug-utils";
import type { KnowledgeArticleCreateInput, KnowledgeArticleUpdateInput } from "./knowledge.schema";
import {
  calculateReadingTime,
  extractHeadings,
  sanitizeKnowledgeHtml,
} from "./knowledge-utils";

export async function ensureUniqueKnowledgeArticleSlug(baseSlug: string, excludeId?: string): Promise<string> {
  const base = slugify(baseSlug) || "article";
  const whereOther = (slug: string) => (excludeId ? { slug, NOT: { id: excludeId } } : { slug });
  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.knowledgeArticle.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

const articleAdminInclude = {
  primaryApp: { select: { id: true, name: true, slug: true } },
  primarySection: { select: { id: true, name: true, slug: true } },
  apps: { include: { app: { select: { id: true, name: true, slug: true } } } },
  sections: { include: { section: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.KnowledgeArticleInclude;

export type AdminKnowledgeArticleListRow = {
  id: string;
  title: string;
  slug: string;
  status: PublishStatus;
  updatedAt: Date;
  primaryAppName: string | null;
  primarySectionName: string | null;
};

export async function listKnowledgeArticlesAdmin(filters?: {
  appId?: string;
  sectionId?: string;
  status?: PublishStatus;
  q?: string;
}): Promise<AdminKnowledgeArticleListRow[]> {
  const where: Prisma.KnowledgeArticleWhereInput = {};
  if (filters?.status) where.status = filters.status;
  if (filters?.appId) {
    where.apps = { some: { appId: filters.appId } };
  }
  if (filters?.sectionId) {
    where.sections = { some: { sectionId: filters.sectionId } };
  }
  if (filters?.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { title: { contains: q } },
      { slug: { contains: q } },
      { excerpt: { contains: q } },
    ];
  }

  const rows = await prisma.knowledgeArticle.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      updatedAt: true,
      primaryApp: { select: { name: true } },
      primarySection: { select: { name: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    status: r.status,
    updatedAt: r.updatedAt,
    primaryAppName: r.primaryApp?.name ?? null,
    primarySectionName: r.primarySection?.name ?? null,
  }));
}

export async function getKnowledgeArticleById(id: string) {
  return prisma.knowledgeArticle.findUnique({
    where: { id },
    include: articleAdminInclude,
  });
}

function resolvePublishedAt(status: PublishStatus, existing?: Date | null): Date | null {
  if (status === PublishStatus.PUBLISHED) {
    return existing ?? new Date();
  }
  return null;
}

async function syncTaxonomies(
  tx: Prisma.TransactionClient,
  articleId: string,
  appIds: string[] | undefined,
  sectionIds: string[] | undefined,
) {
  if (appIds !== undefined) {
    await tx.knowledgeArticleApp.deleteMany({ where: { articleId } });
    if (appIds.length) {
      await tx.knowledgeArticleApp.createMany({
        data: appIds.map((appId) => ({ articleId, appId })),
        skipDuplicates: true,
      });
    }
  }
  if (sectionIds !== undefined) {
    await tx.knowledgeArticleSection.deleteMany({ where: { articleId } });
    if (sectionIds.length) {
      await tx.knowledgeArticleSection.createMany({
        data: sectionIds.map((sectionId) => ({ articleId, sectionId })),
        skipDuplicates: true,
      });
    }
  }
}

export async function createKnowledgeArticle(data: KnowledgeArticleCreateInput, authorId?: string) {
  const slug = await ensureUniqueKnowledgeArticleSlug(data.slug);
  const contentHtml = sanitizeKnowledgeHtml(data.contentHtml);
  const headings = extractHeadings(contentHtml);
  const readingTime = calculateReadingTime(contentHtml);
  const status = data.status;
  const primaryAppId = data.primaryAppId?.trim() || data.appIds[0] || null;
  const primarySectionId = data.primarySectionId?.trim() || data.sectionIds[0] || null;

  return prisma.$transaction(async (tx) => {
    const created = await tx.knowledgeArticle.create({
      data: {
        title: data.title.trim(),
        slug,
        excerpt: data.excerpt?.trim() || null,
        contentHtml,
        contentJson: data.contentJson === undefined ? undefined : (data.contentJson as Prisma.InputJsonValue),
        status,
        publishedAt: resolvePublishedAt(status),
        featuredImageUrl: data.featuredImageUrl?.trim() || null,
        seo: data.seo === undefined || data.seo === null ? undefined : (data.seo as Prisma.InputJsonValue),
        schema: data.schema === undefined || data.schema === null ? undefined : (data.schema as Prisma.InputJsonValue),
        readingTime,
        headings: headings as Prisma.InputJsonValue,
        primaryAppId,
        primarySectionId,
        authorId: authorId ?? null,
      },
    });

    await syncTaxonomies(tx, created.id, data.appIds, data.sectionIds);
    return created;
  });
}

export async function updateKnowledgeArticle(input: KnowledgeArticleUpdateInput, authorId?: string) {
  const existing = await getKnowledgeArticleById(input.id);
  if (!existing) throw new Error("Not found");

  const data: Prisma.KnowledgeArticleUpdateInput = {};
  if (input.title !== undefined) data.title = input.title.trim();
  if (input.slug !== undefined) {
    data.slug = await ensureUniqueKnowledgeArticleSlug(input.slug, input.id);
  }
  if (input.excerpt !== undefined) data.excerpt = input.excerpt.trim() || null;
  if (input.contentHtml !== undefined) {
    const contentHtml = sanitizeKnowledgeHtml(input.contentHtml);
    data.contentHtml = contentHtml;
    data.headings = extractHeadings(contentHtml) as Prisma.InputJsonValue;
    data.readingTime = calculateReadingTime(contentHtml);
  }
  if (input.contentJson !== undefined) {
    data.contentJson = input.contentJson as Prisma.InputJsonValue;
  }
  if (input.featuredImageUrl !== undefined) {
    data.featuredImageUrl = input.featuredImageUrl.trim() || null;
  }
  if (input.seo !== undefined) {
    data.seo = (input.seo ?? undefined) as Prisma.InputJsonValue | undefined;
  }
  if (input.schema !== undefined) {
    data.schema = (input.schema ?? undefined) as Prisma.InputJsonValue | undefined;
  }
  if (input.status !== undefined) {
    data.status = input.status;
    data.publishedAt = resolvePublishedAt(input.status, existing.publishedAt);
  }
  if (input.primaryAppId !== undefined) {
    data.primaryApp = input.primaryAppId
      ? { connect: { id: input.primaryAppId } }
      : { disconnect: true };
  }
  if (input.primarySectionId !== undefined) {
    data.primarySection = input.primarySectionId
      ? { connect: { id: input.primarySectionId } }
      : { disconnect: true };
  }
  if (authorId) {
    data.author = { connect: { id: authorId } };
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.knowledgeArticle.update({
      where: { id: input.id },
      data,
    });
    await syncTaxonomies(tx, input.id, input.appIds, input.sectionIds);
    return updated;
  });
}

export async function deleteKnowledgeArticle(id: string) {
  await prisma.knowledgeArticle.delete({ where: { id } });
}

export async function patchKnowledgeSeo(id: string, seo: unknown) {
  return prisma.knowledgeArticle.update({
    where: { id },
    data: { seo: seo as Prisma.InputJsonValue },
    select: { id: true, slug: true },
  });
}

export type AdminTaxonomyOption = { id: string; name: string; slug: string };

export async function listKnowledgeTaxonomyOptions(): Promise<{
  apps: AdminTaxonomyOption[];
  sections: AdminTaxonomyOption[];
}> {
  const [apps, sections] = await Promise.all([
    prisma.knowledgeApp.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.knowledgeSection.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);
  return { apps, sections };
}
