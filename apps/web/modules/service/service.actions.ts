"use server";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { serviceCreateSchema, serviceUpdateSchema } from "./service.schema";
import * as serviceService from "./service.service";

function revalidateServiceTags(slugs: string[]) {
  revalidateTags(["services", ...slugs.filter(Boolean).map((s) => `service:${s}`)]);
}

export async function createServiceAction(raw: unknown) {
  await requirePermission("services", "create");
  const data = serviceCreateSchema.parse(raw);
  const created = await serviceService.createService(data);
  revalidateServiceTags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updateServiceAction(raw: unknown) {
  await requirePermission("services", "update");
  const data = serviceUpdateSchema.parse(raw);
  const existing = await serviceService.getServiceById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await serviceService.updateService(data);
  revalidateServiceTags([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deleteServiceAction(id: string) {
  await requirePermission("services", "delete");
  const existing = await serviceService.getServiceById(id);
  if (!existing) return { ok: true as const };
  await serviceService.deleteService(id);
  revalidateServiceTags([existing.slug]);
  return { ok: true as const };
}
