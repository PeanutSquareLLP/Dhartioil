import { z } from "zod";
import { PublishStatus } from "@repo/db";
import { seoPayloadSchema } from "@/lib/seo-schema";

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

const base = z.object({
  title: z.string().min(1),
  slug,
  summary: z.string().optional(),
  contentHtml: z.string().optional(),
  status: z.nativeEnum(PublishStatus),
  seo: seoPayloadSchema.optional().nullable(),
  ai: z.record(z.unknown()).optional().nullable(),
  schema: z.record(z.unknown()).optional().nullable(),
});

export const serviceCreateSchema = base;
export const serviceFormSchema = base.extend({ id: z.string().optional() });
export const serviceUpdateSchema = z.object({ id: z.string().min(1) }).and(base.partial());

export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceFormValues = z.infer<typeof serviceFormSchema>;
