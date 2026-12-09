"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { pageCreateSchema, pageUpdateSchema } from "./page.schema";
import * as svc from "./page.service";

function tags(slugs: string[]) {
  revalidateTags(["pages", ...slugs.filter(Boolean).map((s) => `page:${s}`)]);
}

export async function createPageAction(raw: unknown) {
  await requirePermission("pages", "create");
  const data = pageCreateSchema.parse(raw);
  const created = await svc.createPage(data);
  tags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updatePageAction(raw: unknown) {
  await requirePermission("pages", "update");
  const data = pageUpdateSchema.parse(raw);
  const existing = await svc.getPageById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updatePage(data);
  tags([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deletePageAction(id: string) {
  await requirePermission("pages", "delete");
  const existing = await svc.getPageById(id);
  if (!existing) return { ok: true as const };
  await svc.deletePage(id);
  tags([existing.slug]);
  return { ok: true as const };
}

const deleteManySchema = z.array(z.string().min(1)).min(1);

export async function deletePagesAction(rawIds: string[]) {
  await requirePermission("pages", "delete");
  const ids = deleteManySchema.parse(rawIds);
  const slugs = await svc.deletePages(ids);
  tags(slugs);
  return { ok: true as const, count: slugs.length };
}
