import { z } from "zod";
import { PublishStatus } from "@repo/db";

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, "Use a URL-safe slug");

const base = z.object({
  name: z.string().min(1),
  slug,
  items: z.string().min(2),
  status: z.nativeEnum(PublishStatus),
});

export const menuCreateSchema = base;
export const menuFormSchema = base.extend({ id: z.string().optional() });
export const menuUpdateSchema = z.object({ id: z.string().min(1) }).and(base.partial());

export type MenuCreateInput = z.infer<typeof menuCreateSchema>;
export type MenuFormValues = z.infer<typeof menuFormSchema>;
