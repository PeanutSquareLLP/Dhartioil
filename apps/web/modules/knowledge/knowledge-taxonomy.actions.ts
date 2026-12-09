"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import * as tax from "./knowledge-taxonomy.service";

const nameSchema = z.string().min(1, "Name is required").max(200);
const slugSchema = z.string().max(200).optional();
const parentIdSchema = z
  .string()
  .optional()
  .transform((s) => (s?.trim() ? s.trim() : null));

function revalidateKnowledgeTaxonomy() {
  revalidatePath("/admin/knowledge-apps");
  revalidatePath("/admin/knowledge-sections");
  revalidatePath("/admin/knowledge");
  revalidateTags(["knowledge"]);
}

export async function createKnowledgeAppAction(fd: FormData) {
  await requirePermission("knowledge_apps", "create");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const description = String(fd.get("description") ?? "");
  const icon = String(fd.get("icon") ?? "");
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  const row = await tax.createKnowledgeApp({ name, slug, description, icon, parentId });
  revalidateKnowledgeTaxonomy();
  redirect(`/admin/knowledge-apps/${row.id}`);
}

export async function updateKnowledgeAppAction(id: string, fd: FormData) {
  await requirePermission("knowledge_apps", "update");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const description = String(fd.get("description") ?? "");
  const icon = String(fd.get("icon") ?? "");
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  await tax.updateKnowledgeApp(id, { name, slug, description, icon, parentId });
  revalidateKnowledgeTaxonomy();
}

export async function deleteKnowledgeAppAction(id: string) {
  await requirePermission("knowledge_apps", "delete");
  await tax.deleteKnowledgeApp(id);
  revalidateKnowledgeTaxonomy();
  redirect("/admin/knowledge-apps");
}

export async function createKnowledgeSectionAction(fd: FormData) {
  await requirePermission("knowledge_sections", "create");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const description = String(fd.get("description") ?? "");
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  const row = await tax.createKnowledgeSection({ name, slug, description, parentId });
  revalidateKnowledgeTaxonomy();
  redirect(`/admin/knowledge-sections/${row.id}`);
}

export async function updateKnowledgeSectionAction(id: string, fd: FormData) {
  await requirePermission("knowledge_sections", "update");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const description = String(fd.get("description") ?? "");
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  await tax.updateKnowledgeSection(id, { name, slug, description, parentId });
  revalidateKnowledgeTaxonomy();
}

export async function deleteKnowledgeSectionAction(id: string) {
  await requirePermission("knowledge_sections", "delete");
  await tax.deleteKnowledgeSection(id);
  revalidateKnowledgeTaxonomy();
  redirect("/admin/knowledge-sections");
}
