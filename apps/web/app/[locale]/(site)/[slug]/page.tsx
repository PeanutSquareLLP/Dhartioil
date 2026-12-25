import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma, PublishStatus } from "@repo/db";
import { normalizeSchemaToGraph, parseSchemaDocument, parseSeoDocument } from "@repo/seo-workbench";
import { ContentViewTracker } from "@/components/tracking/content-view-tracker";
import { cmsEnabled } from "@/lib/cms-enabled";
import { getOgMetadata } from "@/lib/metadata";
import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const runtime = "nodejs";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (!cmsEnabled) return {};
  const { slug } = await params;
  const [customPage, brand] = await Promise.all([
    prisma.page.findFirst({
      where: { slug, status: PublishStatus.PUBLISHED },
      select: { title: true, seo: true },
    }),
    getResolvedSiteBrand(),
  ]);

  if (!customPage) return {};

  const seo = parseSeoDocument(customPage.seo);
  const title = seo.title?.trim() || `${customPage.title} | ${brand.siteName}`;
  const description = seo.description?.trim() || undefined;

  const baseOg = getOgMetadata(slug, title, description);

  const overrideImage = seo.ogImage?.trim();
  if (overrideImage && baseOg.openGraph?.images) {
    (baseOg.openGraph.images as any)[0].url = overrideImage;
    if (baseOg.twitter) {
      baseOg.twitter.images = [overrideImage];
    }
  }

  return {
    title: {
      absolute: title,
    },
    ...baseOg,
  };
}

/** Page JSON-LD from the CMS `schema` column: graph blocks plus custom JSON-LD, or null when empty. */
function pageJsonLd(schema: unknown): unknown | null {
  const nodes: unknown[] = [...normalizeSchemaToGraph(schema)];
  const custom = parseSchemaDocument(schema).customJsonLd;
  if (custom && typeof custom === "object" && !Array.isArray(custom)) {
    const graph = (custom as { "@graph"?: unknown })["@graph"];
    if (Array.isArray(graph)) nodes.push(...graph);
    else {
      const { "@context": _ctx, ...node } = custom as Record<string, unknown>;
      nodes.push(node);
    }
  }
  if (!nodes.length) return null;
  return { "@context": "https://schema.org", "@graph": nodes };
}

export default async function DynamicSlugPage({ params }: PageProps) {
  // These pages live in the CMS database.
  if (!cmsEnabled) notFound();
  // Loaded here, not at the top: it pulls in jsdom, and a failed load would turn every 404 into a 500.
  const { safeJsonLdHtml, sanitizeCmsHtml } = await import("@/lib/sanitize-cms-html");
  const { slug } = await params;

  const post = await prisma.post.findUnique({
    where: { slug },
    select: { slug: true },
  });

  if (post) {
    redirect(`/blog/${post.slug}`);
  }

  const customPage = await prisma.page.findFirst({
    where: { slug, status: PublishStatus.PUBLISHED },
    select: { id: true, title: true, contentHtml: true, schema: true },
  });

  if (customPage) {
    const jsonLd = pageJsonLd(customPage.schema);
    return (
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        {jsonLd ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLdHtml(jsonLd) }} />
        ) : null}
        <ContentViewTracker contentName={customPage.title} contentId={slug} contentType="article" />
        <h1 className="text-4xl font-bold mb-6">{customPage.title}</h1>
        <div
          className="prose prose-lg dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(customPage.contentHtml || "") }}
        />
      </div>
    );
  }

  notFound();
}
