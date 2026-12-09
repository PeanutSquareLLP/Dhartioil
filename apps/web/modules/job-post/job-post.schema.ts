import { z } from "zod";
import { PublishStatus } from "@repo/db";

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

function descriptionHasContent(value: string): boolean {
  const text = value.replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").trim();
  return text.length > 0 || /<img\b/i.test(value);
}

const base = z.object({
  title: z.string().min(1),
  slug,
  department: z.string().min(1),
  location: z.string().min(1),
  type: z.string().min(1),
  experience: z.string().min(1),
  description: z.string().refine(descriptionHasContent, "Description is required"),
  requirements: z.array(z.string().min(1)).default([]),
  sortOrder: z.number().int().default(0),
  status: z.nativeEnum(PublishStatus),
});

export const jobPostCreateSchema = base;
export const jobPostFormSchema = base.extend({ id: z.string().optional() });
export const jobPostUpdateSchema = z.object({ id: z.string().min(1) }).and(base.partial());

export type JobPostCreateInput = z.infer<typeof jobPostCreateSchema>;
export type JobPostFormValues = z.infer<typeof jobPostFormSchema>;
