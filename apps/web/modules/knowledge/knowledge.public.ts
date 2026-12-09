import { prisma, PublishStatus, type Prisma } from "@repo/db";
import type { KnowledgeHeading } from "./knowledge-utils";

const resolveSasContentHtml = (html: string | null | undefined): string => html ?? "";
const resolveSasImageUrl = (url: string | null | undefined): string | undefined => url ?? undefined;

export type PublicKnowledgeApp = {
  id: string;
  name: string;
  slug: string;
  count: number;
  description: string;
  icon: string;
};

export type PublicKnowledgeSection = {
  id: string;
  name: string;
  slug: string;
  count: number;
  description: string;
};

export type PublicKnowledgeArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  featuredImage?: string | null;
  images?: string[];
  apps: { id: string; name: string; slug: string }[];
  sections: { id: string; name: string; slug: string }[];
  primaryApp?: {
    id: string;
    name: string;
    slug: string;
    icon?: string | null;
    description?: string;
    count?: number;
  } | null;
  primarySection?: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    count?: number;
  } | null;
  date?: string;
  modified?: string;
  readingTime?: string;
  headings?: KnowledgeHeading[];
};

const articlePublicInclude = {
  primaryApp: true,
  primarySection: true,
  apps: { include: { app: true } },
  sections: { include: { section: true } },
} satisfies Prisma.KnowledgeArticleInclude;

type ArticleRow = Prisma.KnowledgeArticleGetPayload<{ include: typeof articlePublicInclude }>;

function mapArticle(row: ArticleRow): PublicKnowledgeArticle {
  const content = resolveSasContentHtml(row.contentHtml ?? "");
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? "",
    content,
    featuredImage: resolveSasImageUrl(row.featuredImageUrl ?? undefined) ?? null,
    images: row.featuredImageUrl ? [resolveSasImageUrl(row.featuredImageUrl) ?? row.featuredImageUrl] : [],
    apps: row.apps.map((a) => ({
      id: a.app.id,
      name: a.app.name,
      slug: a.app.slug,
    })),
    sections: row.sections.map((s) => ({
      id: s.section.id,
      name: s.section.name,
      slug: s.section.slug,
    })),
    primaryApp: row.primaryApp
      ? {
          id: row.primaryApp.id,
          name: row.primaryApp.name,
          slug: row.primaryApp.slug,
          icon: row.primaryApp.icon,
          description: row.primaryApp.description ?? "",
        }
      : null,
    primarySection: row.primarySection
      ? {
          id: row.primarySection.id,
          name: row.primarySection.name,
          slug: row.primarySection.slug,
          description: row.primarySection.description ?? "",
        }
      : null,
    date: (row.publishedAt ?? row.createdAt).toISOString(),
    modified: row.updatedAt.toISOString(),
    readingTime: row.readingTime ?? undefined,
    headings: Array.isArray(row.headings) ? (row.headings as KnowledgeHeading[]) : undefined,
  };
}

export async function getPublishedKnowledgeArticles(): Promise<PublicKnowledgeArticle[]> {
  const rows = await prisma.knowledgeArticle.findMany({
    where: { status: PublishStatus.PUBLISHED },
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
    include: articlePublicInclude,
  });
  return rows.map(mapArticle);
}

export async function getKnowledgeAppsPublic(): Promise<PublicKnowledgeApp[]> {
  const rows = await prisma.knowledgeApp.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: {
          articles: {
            where: { article: { status: PublishStatus.PUBLISHED } },
          },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    count: r._count.articles,
    description: r.description ?? "",
    icon: r.icon || "/sas/knowledge-icons/Discuss.svg",
  }));
}

export async function getKnowledgeSectionsPublic(): Promise<PublicKnowledgeSection[]> {
  const rows = await prisma.knowledgeSection.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: {
          articles: {
            where: { article: { status: PublishStatus.PUBLISHED } },
          },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    count: r._count.articles,
    description: r.description ?? "",
  }));
}

export async function getPublishedKnowledgeArticleBySlug(slug: string): Promise<PublicKnowledgeArticle | null> {
  const row = await prisma.knowledgeArticle.findFirst({
    where: { slug, status: PublishStatus.PUBLISHED },
    include: articlePublicInclude,
  });
  return row ? mapArticle(row) : null;
}

export async function getKnowledgeAppBySlugPublic(slug: string): Promise<PublicKnowledgeApp | null> {
  const apps = await getKnowledgeAppsPublic();
  return apps.find((a) => a.slug === slug) ?? null;
}

export type KnowledgeRouteData =
  | {
      kind: "listing";
      filterApp?: string;
      title: string;
      name: string;
      subtitle: string;
      articles: PublicKnowledgeArticle[];
      apps: PublicKnowledgeApp[];
    }
  | {
      kind: "single";
      article: PublicKnowledgeArticle;
      articles: PublicKnowledgeArticle[];
      apps: PublicKnowledgeApp[];
      title: string;
      name: string;
      subtitle: string;
      contentHtml: string;
      heroImage?: string;
      primaryApp?: PublicKnowledgeArticle["primaryApp"];
      primarySection?: PublicKnowledgeArticle["primarySection"];
      headings?: KnowledgeHeading[];
      readingTime?: string;
    };

export async function resolveKnowledgeRoute(slugParts: string[] | undefined): Promise<KnowledgeRouteData | null> {
  const [articles, apps] = await Promise.all([getPublishedKnowledgeArticles(), getKnowledgeAppsPublic()]);
  const parts = slugParts ?? [];

  if (parts.length === 0) {
    return {
      kind: "listing",
      title: "Knowledge Base",
      name: "Knowledge Base",
      subtitle: "Tutorials, user guides, and technical documentation.",
      articles,
      apps,
    };
  }

  if ((parts[0] === "app" || parts[0] === "category") && parts[1]) {
    const appSlug = parts[1];
    const matched = apps.find((a) => a.slug === appSlug);
    if (!matched) return null;
    return {
      kind: "listing",
      filterApp: matched.slug,
      title: matched.name,
      name: matched.name,
      subtitle: matched.description || `Guides and documentation for ${matched.name}.`,
      articles,
      apps,
    };
  }

  if (parts.length === 1) {
    const slugPart = parts[0];
    if (!slugPart) return null;
    const article =
      articles.find((a) => a.slug === slugPart) ?? (await getPublishedKnowledgeArticleBySlug(slugPart));
    if (!article) return null;
    return {
      kind: "single",
      article,
      articles,
      apps,
      title: article.title,
      name: article.title,
      subtitle: article.excerpt,
      contentHtml: article.content,
      heroImage: resolveSasImageUrl(article.featuredImage ?? undefined),
      primaryApp: article.primaryApp,
      primarySection: article.primarySection,
      headings: article.headings,
      readingTime: article.readingTime,
    };
  }

  return null;
}
