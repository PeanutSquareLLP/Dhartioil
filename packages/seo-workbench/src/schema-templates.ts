import type { JsonLdBlock } from "./types";

/** Context available when inserting a template from the post editor. */
export type SchemaTemplateContext = {
  title: string;
  slug: string;
  siteBase: string;
  excerpt?: string;
  featuredImageUrl?: string;
  authorName?: string | null;
};

function postUrl(ctx: SchemaTemplateContext): string {
  const base = ctx.siteBase.replace(/\/$/, "");
  return `${base}/blog/${ctx.slug}`;
}

function baseThing(ctx: SchemaTemplateContext, type: string): Record<string, unknown> {
  const url = postUrl(ctx);
  const headline = ctx.title?.trim() || "Untitled";
  const description = ctx.excerpt?.trim() || undefined;
  const image = ctx.featuredImageUrl?.trim() || undefined;
  const author =
    ctx.authorName?.trim() ?
      { "@type": "Person", name: ctx.authorName.trim() }
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": type,
    headline,
    url,
    description,
    image: image ? { "@type": "ImageObject", url: image } : undefined,
    author,
  };
}

/** Richer Article starter (Rank Math–style baseline fields). */
function articleData(ctx: SchemaTemplateContext): Record<string, unknown> {
  const o = baseThing(ctx, "Article");
  const image = ctx.featuredImageUrl?.trim();
  return {
    ...o,
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl(ctx) },
    image: image ? [image] : o.image,
  };
}

function blogPostingData(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    ...baseThing(ctx, "BlogPosting"),
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl(ctx) },
  };
}

function newsArticleData(ctx: SchemaTemplateContext): Record<string, unknown> {
  return { ...baseThing(ctx, "NewsArticle") };
}

function webPageData(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: ctx.title?.trim() || "Page",
    url: postUrl(ctx),
    description: ctx.excerpt?.trim() || undefined,
  };
}

function faqPageStub(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [] as unknown[],
  };
}

function productStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: ctx.title?.trim() || "Product",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function eventStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ctx.title?.trim() || "Event",
    url: postUrl(ctx),
    description: ctx.excerpt?.trim() || undefined,
  };
}

function organizationStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: ctx.title?.trim() || "Organization",
    url: postUrl(ctx),
  };
}

function personStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: ctx.title?.trim() || "Person",
    url: postUrl(ctx),
  };
}

function recipeStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: ctx.title?.trim() || "Recipe",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function howToStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: ctx.title?.trim() || "How-to",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
    step: [] as unknown[],
  };
}

function jobPostingStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: ctx.title?.trim() || "Job title",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function courseStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: ctx.title?.trim() || "Course",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function bookStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: ctx.title?.trim() || "Book",
    url: postUrl(ctx),
  };
}

function videoObjectStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: ctx.title?.trim() || "Video",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function softwareAppStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: ctx.title?.trim() || "Application",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function serviceStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: ctx.title?.trim() || "Service",
    description: ctx.excerpt?.trim() || undefined,
    url: postUrl(ctx),
  };
}

function restaurantStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: ctx.title?.trim() || "Restaurant",
    url: postUrl(ctx),
  };
}

function musicRecordingStub(ctx: SchemaTemplateContext): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "MusicRecording",
    name: ctx.title?.trim() || "Recording",
    url: postUrl(ctx),
  };
}

export type SchemaTemplateRegistryEntry = {
  id: string;
  label: string;
  description?: string;
  build: (ctx: SchemaTemplateContext) => Record<string, unknown>;
};

/** Ordered list for the schema generator grid (all enabled; no paywall). */
export const SCHEMA_TEMPLATE_REGISTRY: SchemaTemplateRegistryEntry[] = [
  { id: "Article", label: "Article", build: articleData },
  { id: "BlogPosting", label: "Blog posting", build: blogPostingData },
  { id: "NewsArticle", label: "News article", build: newsArticleData },
  { id: "WebPage", label: "Web page", build: webPageData },
  { id: "FAQPage", label: "FAQ page", build: faqPageStub },
  { id: "Product", label: "Product", build: productStub },
  { id: "Event", label: "Event", build: eventStub },
  { id: "Organization", label: "Organization", build: organizationStub },
  { id: "Person", label: "Person", build: personStub },
  { id: "Recipe", label: "Recipe", build: recipeStub },
  { id: "HowTo", label: "HowTo", build: howToStub },
  { id: "JobPosting", label: "Job posting", build: jobPostingStub },
  { id: "Course", label: "Course", build: courseStub },
  { id: "Book", label: "Book", build: bookStub },
  { id: "VideoObject", label: "Video", build: videoObjectStub },
  { id: "SoftwareApplication", label: "Software", build: softwareAppStub },
  { id: "Service", label: "Service", build: serviceStub },
  { id: "Restaurant", label: "Restaurant", build: restaurantStub },
  { id: "MusicRecording", label: "Music", build: musicRecordingStub },
];

export function buildStarterJsonLdForType(typeId: string, ctx: SchemaTemplateContext): Record<string, unknown> {
  const entry = SCHEMA_TEMPLATE_REGISTRY.find((e) => e.id === typeId);
  if (entry) return entry.build(ctx);
  return baseThing(ctx, typeId);
}

export function createJsonLdBlockFromTemplate(typeId: string, ctx: SchemaTemplateContext): JsonLdBlock {
  const data = buildStarterJsonLdForType(typeId, ctx);
  const label = SCHEMA_TEMPLATE_REGISTRY.find((e) => e.id === typeId)?.label ?? typeId;
  return {
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `block-${Date.now()}`,
    label,
    data: data as Record<string, unknown>,
  };
}

/** Curated @types for the custom-schema combobox (+ free text "Other"). */
export const CUSTOM_SCHEMA_TYPE_OPTIONS = [
  "Article",
  "BlogPosting",
  "NewsArticle",
  "WebPage",
  "FAQPage",
  "Product",
  "Event",
  "Organization",
  "Person",
  "Recipe",
  "HowTo",
  "JobPosting",
  "Course",
  "Book",
  "VideoObject",
  "SoftwareApplication",
  "Service",
  "Restaurant",
  "LocalBusiness",
  "MedicalWebPage",
  "SpeakableSpecification",
] as const;
