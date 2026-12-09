"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/rbac";
import { categoryNameError } from "@/modules/taxonomy/category-name";
import {
  createCategory,
  createTag,
  deleteCategories,
  deleteCategory,
  deleteTag,
  getCategoryById,
  updateCategory,
  updateTag,
} from "@/modules/taxonomy/taxonomy.service";

const nameSchema = z.string().min(1, "Name is required").max(200);
const slugSchema = z.string().max(200).optional();

const parentIdSchema = z
  .string()
  .optional()
  .transform((s) => (s?.trim() ? s.trim() : null));

function revalidateTaxonomy() {
  revalidatePath("/admin/categories");
  revalidatePath("/admin/tags");
  revalidatePath("/admin/posts");
}

export async function createCategoryAction(fd: FormData) {
  await requirePermission("categories", "create");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  await createCategory({ name, slug, parentId });
  redirect("/admin/categories");
}

/** Creates a category without leaving the current page. Same permission as the categories admin form. */
export async function createCategoryInlineAction(input: { name: string; parentId?: string | null }) {
  await requirePermission("categories", "create");
  const name = input.name.trim();
  const nameError = categoryNameError(name);
  if (nameError) throw new Error(nameError);
  const parentId = parentIdSchema.parse(input.parentId ?? "");
  const { id } = await createCategory({ name, parentId });
  const row = await getCategoryById(id);
  if (!row) throw new Error("Category was not created");
  return row;
}

export async function updateCategoryAction(id: string, fd: FormData) {
  await requirePermission("categories", "update");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const parentId = parentIdSchema.parse(String(fd.get("parentId") ?? ""));
  await updateCategory(id, { name, slug, parentId });
}

export async function deleteCategoryAction(id: string) {
  await requirePermission("categories", "delete");
  await deleteCategory(id);
  redirect("/admin/categories");
}

export async function deleteCategoriesAction(ids: string[]) {
  await requirePermission("categories", "delete");
  if (!Array.isArray(ids) || ids.length === 0) throw new Error("Select at least one category");
  if (ids.length > 200) throw new Error("Too many categories selected");
  const deleted = await deleteCategories(ids);
  return { deleted };
}

export async function createTagAction(fd: FormData) {
  await requirePermission("tags", "create");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  const row = await createTag({ name, slug });
  revalidateTaxonomy();
  redirect(`/admin/tags/${row.id}`);
}

export async function updateTagAction(id: string, fd: FormData) {
  await requirePermission("tags", "update");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const slugRaw = String(fd.get("slug") ?? "").trim();
  const slug = slugRaw ? slugSchema.parse(slugRaw) : undefined;
  await updateTag(id, { name, slug });
  revalidateTaxonomy();
}

export async function deleteTagAction(id: string) {
  await requirePermission("tags", "delete");
  await deleteTag(id);
  revalidateTaxonomy();
  redirect("/admin/tags");
}
