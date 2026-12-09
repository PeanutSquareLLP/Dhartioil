"use server";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { testimonialCreateSchema, testimonialUpdateSchema } from "./testimonial.schema";
import * as svc from "./testimonial.service";

function tags() {
  revalidateTags(["testimonials"]);
}

export async function createTestimonialAction(raw: unknown) {
  await requirePermission("testimonials", "create");
  const data = testimonialCreateSchema.parse(raw);
  const created = await svc.createTestimonial(data);
  tags();
  return { ok: true as const, id: created.id };
}

export async function updateTestimonialAction(raw: unknown) {
  await requirePermission("testimonials", "update");
  const data = testimonialUpdateSchema.parse(raw);
  await svc.updateTestimonial(data);
  tags();
  return { ok: true as const };
}

export async function deleteTestimonialAction(id: string) {
  await requirePermission("testimonials", "delete");
  await svc.deleteTestimonial(id);
  tags();
  return { ok: true as const };
}
