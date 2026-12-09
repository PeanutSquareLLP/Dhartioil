import { z } from "zod";

export const robotsFlagsSchema = z.object({
  index: z.boolean().default(true),
  follow: z.boolean().default(true),
  noArchive: z.boolean().optional(),
  noImageIndex: z.boolean().optional(),
  noSnippet: z.boolean().optional(),
});

export type RobotsFlags = z.infer<typeof robotsFlagsSchema>;

export const robotsAdvancedSchema = z.object({
  maxSnippet: z.number().optional(),
  maxVideoPreview: z.number().optional(),
  maxImagePreview: z.enum(["none", "standard", "large"]).optional(),
});

export const seoDocumentSchema = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
    ogImage: z.string().optional(),
    ogTitle: z.string().optional(),
    ogDescription: z.string().optional(),
    twitterTitle: z.string().optional(),
    twitterDescription: z.string().optional(),
    twitterImage: z.string().optional(),
    canonicalUrl: z.string().optional(),
    focusKeyword: z.string().optional(),
    /** Pillar / cornerstone content flag (display + persistence; scoring can use later) */
    pillarContent: z.boolean().optional(),
    additionalKeywords: z.array(z.string()).optional(),
    primaryEntity: z.string().optional(),
    robots: robotsFlagsSchema.optional(),
    robotsAdvanced: robotsAdvancedSchema.optional(),
  })
  .passthrough();

export type SeoDocument = z.infer<typeof seoDocumentSchema>;

export const jsonLdBlockSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
});

export type JsonLdBlock = z.infer<typeof jsonLdBlockSchema>;

export const schemaDocumentSchema = z.object({
  graph: z.array(jsonLdBlockSchema).optional(),
  /** Raw overrides merged last on publish */
  customJsonLd: z.unknown().optional(),
});

export type SchemaDocument = z.infer<typeof schemaDocumentSchema>;

export function parseSeoDocument(input: unknown): SeoDocument {
  const parsed = seoDocumentSchema.safeParse(input ?? {});
  return parsed.success ? parsed.data : {};
}

export function parseSchemaDocument(input: unknown): SchemaDocument {
  const parsed = schemaDocumentSchema.safeParse(input ?? {});
  return parsed.success ? parsed.data : {};
}
