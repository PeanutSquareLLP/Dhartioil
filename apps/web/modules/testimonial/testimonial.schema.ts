import { z } from "zod";
import { PublishStatus } from "@repo/db";
import { seoPayloadSchema } from "@/lib/seo-schema";

const base = z.object({
  quote: z.string().min(1),
  author: z.string().min(1),
  role: z.string().optional(),
  company: z.string().optional(),
  sortOrder: z.number().int().default(0),
  status: z.nativeEnum(PublishStatus),
  seo: seoPayloadSchema.optional().nullable(),
  ai: z.record(z.unknown()).optional().nullable(),
  schema: z.record(z.unknown()).optional().nullable(),
});

export const testimonialCreateSchema = base;
export const testimonialFormSchema = base.extend({ id: z.string().optional() });
export const testimonialUpdateSchema = z.object({ id: z.string().min(1) }).and(base.partial());

export type TestimonialCreateInput = z.infer<typeof testimonialCreateSchema>;
export type TestimonialFormValues = z.infer<typeof testimonialFormSchema>;
