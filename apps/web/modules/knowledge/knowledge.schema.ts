import { z } from "zod";
import { PublishStatus } from "@repo/db";
import { safeMediaHrefSchema } from "@/lib/safe-media-href";
import { seoPayloadSchema } from "@/lib/seo-schema";

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

const articleBase = z.object({
  title: z.string().min(1),
  slug,
  excerpt: z.string().optional().default(""),
  contentHtml: z.string().optional().default(""),
  contentJson: z.unknown().optional().nullable(),
  status: z.nativeEnum(PublishStatus),
  featuredImageUrl: safeMediaHrefSchema.optional().default(""),
  appIds: z.array(z.string()).optional().default([]),
  sectionIds: z.array(z.string()).optional().default([]),
  primaryAppId: z.string().optional().nullable(),
  primarySectionId: z.string().optional().nullable(),
  seo: seoPayloadSchema.optional().nullable(),
  schema: z.unknown().optional().nullable(),
});

export const knowledgeArticleCreateSchema = articleBase;
export const knowledgeArticleFormSchema = articleBase.extend({ id: z.string().optional() });
export const knowledgeArticleUpdateSchema = z.object({ id: z.string().min(1) }).and(articleBase.partial());

export type KnowledgeArticleCreateInput = z.infer<typeof knowledgeArticleCreateSchema>;
export type KnowledgeArticleFormValues = z.infer<typeof knowledgeArticleFormSchema>;
export type KnowledgeArticleUpdateInput = z.infer<typeof knowledgeArticleUpdateSchema>;
