import type { SeoDocument } from "./types";
import { parseSchemaDocument } from "./types";
import { extractFaqPairs } from "./text";

/** Normalize DB `schema` JSON into a flat list of JSON-LD objects. */
export function normalizeSchemaToGraph(schema: unknown): unknown[] {
  const d = parseSchemaDocument(schema);
  if (d.graph?.length) {
    return d.graph.map((b) => b.data);
  }
  if (schema && typeof schema === "object") {
    const o = schema as Record<string, unknown>;
    if (Array.isArray(o["@graph"])) {
      return o["@graph"] as unknown[];
    }
    if (o["@type"] && o["@context"]) {
      return [schema];
    }
  }
  return [];
}

export function buildDefaultArticleJsonLd(input: {
  title: string;
  slug: string;
  urlBase: string;
  publishedAt?: string | null;
  modifiedAt?: string;
  authorName?: string | null;
  description?: string | null;
  image?: string | null;
  publisher?: { name: string; logoUrl?: string; url?: string } | null;
}): Record<string, unknown> {
  const url = `${input.urlBase.replace(/\/$/, "")}/blog/${input.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.title,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    description: input.description || undefined,
    image: input.image || undefined,
    datePublished: input.publishedAt ?? undefined,
    dateModified: input.modifiedAt,
    author: input.authorName
      ? { "@type": "Person", name: input.authorName }
      : input.publisher
        ? { "@type": "Organization", name: input.publisher.name }
        : undefined,
    publisher: input.publisher
      ? {
          "@type": "Organization",
          name: input.publisher.name,
          url: input.publisher.url || undefined,
          logo: input.publisher.logoUrl
            ? { "@type": "ImageObject", url: input.publisher.logoUrl }
            : undefined,
        }
      : undefined,
  };
}

export function buildFaqPageJsonLd(faqs: { question: string; answer: string }[]): Record<string, unknown> | null {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };
}

/** Merge custom graph blocks + FAQ from HTML + fallback article */
export function mergePostJsonLd(input: {
  contentHtml: string;
  seo: SeoDocument;
  article: Record<string, unknown>;
  /** Normalized JSON-LD nodes (see `normalizeSchemaToGraph`) */
  existingNodes?: unknown[] | null;
  customJsonLd?: unknown;
  /** Generated nodes (e.g. BreadcrumbList) added only when the post schema has no node of that @type */
  fallbackNodes?: Record<string, unknown>[];
}): unknown {
  const faq = buildFaqPageJsonLd(extractFaqPairs(input.contentHtml));
  const graph: unknown[] = [];

  if (Array.isArray(input.existingNodes)) {
    for (const node of input.existingNodes) {
      graph.push(node);
    }
  }

  const hasArticle = graph.some(
    (n) => n && typeof n === "object" && ["BlogPosting", "Article"].includes(String((n as { "@type"?: string })["@type"])),
  );
  const custom =
    input.customJsonLd && typeof input.customJsonLd === "object" ? input.customJsonLd : null;
  const customNodes = custom
    ? Array.isArray((custom as { "@graph"?: unknown[] })["@graph"])
      ? ((custom as { "@graph": unknown[] })["@graph"] as unknown[])
      : [custom]
    : [];
  // The post's own schema (graph blocks or custom JSON-LD) wins; generated nodes are fallbacks only.
  const ownTypes = jsonLdTypes([...graph, ...customNodes]);
  if (!hasArticle && !ownTypes.has("BlogPosting") && !ownTypes.has("Article")) graph.unshift(input.article);
  if (faq && !ownTypes.has("FAQPage")) graph.push(faq);
  for (const node of input.fallbackNodes ?? []) {
    const types = jsonLdTypes([node]);
    if ([...types].some((t) => ownTypes.has(t))) continue;
    graph.push(node);
  }
  if (custom) {
    graph.push(custom);
  }

  if (graph.length === 1) return graph[0];
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Collect @type values (string or string[]) from JSON-LD nodes. */
export function jsonLdTypes(nodes: unknown[]): Set<string> {
  const out = new Set<string>();
  for (const n of nodes) {
    if (!n || typeof n !== "object") continue;
    const t = (n as { "@type"?: unknown })["@type"];
    for (const v of Array.isArray(t) ? t : [t]) if (typeof v === "string") out.add(v);
  }
  return out;
}
