import { z } from "zod";
import { PublishStatus } from "@repo/db";
import { safeMediaHrefSchema } from "@/lib/safe-media-href";
import { seoPayloadSchema } from "@/lib/seo-schema";

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

const base = z.object({
  name: z.string().min(1),
  slug,
  logoUrl: safeMediaHrefSchema.optional(),
  website: z.string().optional(),
  status: z.nativeEnum(PublishStatus),
  seo: seoPayloadSchema.optional().nullable(),
  ai: z.record(z.unknown()).optional().nullable(),
  schema: z.record(z.unknown()).optional().nullable(),
});

export const clientCreateSchema = base;
export const clientFormSchema = base.extend({ id: z.string().optional() });
export const clientUpdateSchema = z.object({ id: z.string().min(1) }).and(base.partial());

export type ClientCreateInput = z.infer<typeof clientCreateSchema>;
export type ClientFormValues = z.infer<typeof clientFormSchema>;
