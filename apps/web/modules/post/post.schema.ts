import { z } from "zod";
import { PublishStatus } from "@repo/db";
import { safeMediaHrefSchema } from "@/lib/safe-media-href";
import { seoPayloadSchema } from "@/lib/seo-schema";

export { seoPayloadSchema };

const optionalDate = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.union([z.coerce.date(), z.null()]).optional(),
);

const postPayloadBase = {
  title: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use URL-safe slug"),
  excerpt: z.string().optional(),
  contentHtml: z.string().optional(),
  contentJson: z.unknown().optional(),
  status: z.nativeEnum(PublishStatus),
  scheduledPublishAt: optionalDate,
  isSticky: z.boolean().optional().default(false),
  passwordProtected: z.boolean().optional().default(false),
  /** Plain password when setting or changing protection; never persisted. */
  visibilityPassword: z.string().optional().default(""),
  categoryIds: z.array(z.string()).optional().default([]),
  tags: z.array(z.string()).optional().default([]),
  seo: seoPayloadSchema.optional().nullable(),
  featuredImageUrl: safeMediaHrefSchema.optional(),
  schema: z.unknown().optional().nullable(),
};

const postPayloadSchema = z.object(postPayloadBase);

function refineScheduledPost(data: z.infer<typeof postPayloadSchema>, ctx: z.RefinementCtx) {
  if (data.status === PublishStatus.SCHEDULED) {
    if (!data.scheduledPublishAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledPublishAt"],
        message: "Pick a date and time for scheduled posts.",
      });
    } else if (data.scheduledPublishAt.getTime() <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledPublishAt"],
        message: "Scheduled time must be in the future.",
      });
    }
  }
}

export const postCreateSchema = postPayloadSchema.superRefine(refineScheduledPost);

export const postUpdateSchema = z
  .object({ id: z.string().min(1) })
  .and(z.object(postPayloadBase).partial())
  .superRefine((data, ctx) => {
    if (data.status === PublishStatus.SCHEDULED) {
      if (!data.scheduledPublishAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["scheduledPublishAt"],
          message: "Pick a date and time for scheduled posts.",
        });
      } else if (data.scheduledPublishAt.getTime() <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["scheduledPublishAt"],
          message: "Scheduled time must be in the future.",
        });
      }
    }
  });

export type PostCreateInput = z.infer<typeof postCreateSchema>;
export type PostUpdateInput = z.infer<typeof postUpdateSchema>;

export const postFormSchema = postPayloadSchema.extend({ id: z.string().optional() }).superRefine(refineScheduledPost);

export type PostFormValues = z.infer<typeof postFormSchema>;

export const autosavePostSchema = z.object({
  postId: z.string().min(1),
  title: z.string(),
  excerpt: z.string().optional().nullable(),
  contentHtml: z.string().optional().nullable(),
  contentJson: z.unknown().optional().nullable(),
});

export type AutosavePostInput = z.infer<typeof autosavePostSchema>;
