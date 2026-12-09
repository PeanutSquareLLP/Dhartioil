"use server";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { clientCreateSchema, clientUpdateSchema } from "./client.schema";
import * as svc from "./client.service";

function tags(slugs: string[]) {
  revalidateTags(["clients", ...slugs.filter(Boolean).map((s) => `client:${s}`)]);
}

export async function createClientAction(raw: unknown) {
  await requirePermission("clients", "create");
  const data = clientCreateSchema.parse(raw);
  const created = await svc.createClient(data);
  tags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updateClientAction(raw: unknown) {
  await requirePermission("clients", "update");
  const data = clientUpdateSchema.parse(raw);
  const existing = await svc.getClientById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateClient(data);
  tags([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deleteClientAction(id: string) {
  await requirePermission("clients", "delete");
  const existing = await svc.getClientById(id);
  if (!existing) return { ok: true as const };
  await svc.deleteClient(id);
  tags([existing.slug]);
  return { ok: true as const };
}
