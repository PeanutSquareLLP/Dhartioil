"use server";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { menuCreateSchema, menuUpdateSchema } from "./menu.schema";
import * as svc from "./menu.service";

function tags(slugs: string[]) {
  revalidateTags(["menus", ...slugs.filter(Boolean).map((s) => `menu:${s}`)]);
}

export async function createMenuAction(raw: unknown) {
  await requirePermission("menus", "create");
  const data = menuCreateSchema.parse(raw);
  const created = await svc.createMenu(data);
  tags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updateMenuAction(raw: unknown) {
  await requirePermission("menus", "update");
  const data = menuUpdateSchema.parse(raw);
  const existing = await svc.getMenuById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateMenu(data);
  tags([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deleteMenuAction(id: string) {
  await requirePermission("menus", "delete");
  const existing = await svc.getMenuById(id);
  if (!existing) return { ok: true as const };
  await svc.deleteMenu(id);
  tags([existing.slug]);
  return { ok: true as const };
}
