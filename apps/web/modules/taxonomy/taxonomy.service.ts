import { prisma } from "@repo/db";
import { slugify } from "@/modules/post/slug-utils";
import { categoryNameError } from "@/modules/taxonomy/category-name";

function prismaErrorMeta(e: unknown): { code?: string; column?: string } {
  if (typeof e !== "object" || e === null) return {};
  const code = "code" in e && typeof (e as { code: unknown }).code === "string" ? (e as { code: string }).code : undefined;
  const meta = "meta" in e ? (e as { meta?: unknown }).meta : undefined;
  const column =
    typeof meta === "object" &&
    meta !== null &&
    "column" in meta &&
    typeof (meta as { column: unknown }).column === "string"
      ? (meta as { column: string }).column
      : undefined;
  return { code, column };
}

function isMissingCategoryParentIdColumn(e: unknown): boolean {
  const { code, column } = prismaErrorMeta(e);
  return code === "P2022" && Boolean(column?.includes("parentId"));
}

export async function ensureUniqueCategorySlug(baseSlug: string, excludeCategoryId?: string): Promise<string> {
  const base = slugify(baseSlug) || "category";
  const whereOther = (slug: string) =>
    excludeCategoryId ? { slug, NOT: { id: excludeCategoryId } } : { slug };

  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.category.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export async function ensureUniqueTagSlug(baseSlug: string, excludeTagId?: string): Promise<string> {
  const base = slugify(baseSlug) || "tag";
  const whereOther = (slug: string) =>
    excludeTagId ? { slug, NOT: { id: excludeTagId } } : { slug };

  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.tag.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export type AdminCategoryListRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentName: string | null;
  postCount: number;
  childCount: number;
};

export async function listCategoriesWithMeta(): Promise<AdminCategoryListRow[]> {
  try {
    const rows = await prisma.category.findMany({
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        parent: { select: { name: true } },
        _count: { select: { postCategories: true, children: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      parentId: r.parentId,
      parentName: r.parent?.name ?? null,
      postCount: r._count.postCategories,
      childCount: r._count.children,
    }));
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    const rows = await prisma.category.findMany({
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { postCategories: true } },
      },
    });
    return rows.map((r) => ({
      ...r,
      parentId: null,
      parentName: null,
      postCount: r._count.postCategories,
      childCount: 0,
    }));
  }
}

export type AdminCategoryDetail = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
};

export async function getCategoryById(id: string): Promise<AdminCategoryDetail | null> {
  try {
    const row = await prisma.category.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true, parentId: true },
    });
    return row;
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    const row = await prisma.category.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true },
    });
    if (!row) return null;
    return { ...row, parentId: null };
  }
}

export async function collectDescendantIdsIncludingSelf(rootId: string): Promise<Set<string>> {
  const out = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const cur = queue.shift()!;
    try {
      const children = await prisma.category.findMany({
        where: { parentId: cur },
        select: { id: true },
      });
      for (const c of children) {
        if (!out.has(c.id)) {
          out.add(c.id);
          queue.push(c.id);
        }
      }
    } catch (e) {
      if (!isMissingCategoryParentIdColumn(e)) throw e;
      break;
    }
  }
  return out;
}

export async function createCategory(input: {
  name: string;
  slug?: string;
  parentId?: string | null;
}): Promise<{ id: string }> {
  const name = input.name.trim();
  const nameError = categoryNameError(name);
  if (nameError) throw new Error(nameError);
  const slug = await ensureUniqueCategorySlug((input.slug?.trim() || slugify(name)) || name);

  const parentId = input.parentId?.trim() || null;
  if (parentId) {
    const p = await prisma.category.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent category not found");
  }

  try {
    const row = await prisma.category.create({
      data: { name, slug, parentId },
      select: { id: true },
    });
    return row;
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    const row = await prisma.category.create({
      data: { name, slug },
      select: { id: true },
    });
    return row;
  }
}

export async function updateCategory(
  id: string,
  input: { name: string; slug?: string; parentId?: string | null },
): Promise<void> {
  const existing = await getCategoryById(id);
  if (!existing) throw new Error("Category not found");

  const name = input.name.trim();
  const nameError = categoryNameError(name);
  if (nameError) throw new Error(nameError);

  let resolvedSlug = existing.slug;
  const slugInput = input.slug?.trim();
  if (slugInput !== undefined && slugInput !== existing.slug) {
    resolvedSlug = await ensureUniqueCategorySlug(slugInput, id);
  }

  const parentId = input.parentId === undefined ? existing.parentId : input.parentId?.trim() || null;

  if (parentId) {
    if (parentId === id) throw new Error("Category cannot be its own parent");
    const blocked = await collectDescendantIdsIncludingSelf(id);
    if (blocked.has(parentId)) throw new Error("Invalid parent (cannot nest under a descendant)");
    const p = await prisma.category.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent category not found");
  }

  try {
    await prisma.category.update({
      where: { id },
      data: { name, slug: resolvedSlug, parentId },
    });
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    await prisma.category.update({
      where: { id },
      data: { name, slug: resolvedSlug },
    });
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    const childCount = await prisma.category.count({ where: { parentId: id } });
    if (childCount > 0) throw new Error("Remove or reassign subcategories before deleting this category.");
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
  }
  await prisma.category.delete({ where: { id } });
}

/** Deletes selected categories, children before parents. A parent with an unselected subcategory is left in place and reported. */
export async function deleteCategories(ids: string[]): Promise<number> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) return 0;

  let rows: { id: string; parentId: string | null; name: string }[];
  try {
    rows = await prisma.category.findMany({
      where: { id: { in: unique } },
      select: { id: true, parentId: true, name: true },
    });
  } catch (e) {
    if (!isMissingCategoryParentIdColumn(e)) throw e;
    for (const id of unique) await deleteCategory(id);
    return unique.length;
  }

  const selected = new Set(rows.map((row) => row.id));
  for (const row of rows) {
    const outsideChildren = await prisma.category.count({
      where: { parentId: row.id, NOT: { id: { in: [...selected] } } },
    });
    if (outsideChildren > 0) {
      throw new Error(`Remove or reassign subcategories before deleting "${row.name}".`);
    }
  }

  const remaining = new Map(rows.map((row) => [row.id, row.parentId]));
  let deleted = 0;
  while (remaining.size > 0) {
    const parentIds = new Set([...remaining.values()].filter((id): id is string => Boolean(id)));
    const leaves = [...remaining.keys()].filter((id) => !parentIds.has(id));
    if (leaves.length === 0) throw new Error("Could not delete the selected categories.");
    for (const id of leaves) {
      await deleteCategory(id);
      remaining.delete(id);
      deleted += 1;
    }
  }
  return deleted;
}

export type AdminTagListRow = { id: string; name: string; slug: string; postCount: number };

export async function listTagsWithMeta(): Promise<AdminTagListRow[]> {
  const rows = await prisma.tag.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { postTags: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    postCount: r._count.postTags,
  }));
}

export type AdminTagDetail = { id: string; name: string; slug: string };

export async function getTagById(id: string): Promise<AdminTagDetail | null> {
  return prisma.tag.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true },
  });
}

export async function createTag(input: { name: string; slug?: string }): Promise<{ id: string }> {
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");
  const slug = await ensureUniqueTagSlug((input.slug?.trim() || slugify(name)) || name);
  return prisma.tag.create({ data: { name, slug }, select: { id: true } });
}

export async function updateTag(id: string, input: { name: string; slug?: string }): Promise<void> {
  const existing = await getTagById(id);
  if (!existing) throw new Error("Tag not found");

  const name = input.name.trim();
  if (!name) throw new Error("Name is required");

  let resolvedSlug = existing.slug;
  const slugInput = input.slug?.trim();
  if (slugInput !== undefined && slugInput !== existing.slug) {
    resolvedSlug = await ensureUniqueTagSlug(slugInput, id);
  }

  await prisma.tag.update({
    where: { id },
    data: { name, slug: resolvedSlug },
  });
}

export async function deleteTag(id: string): Promise<void> {
  await prisma.tag.delete({ where: { id } });
}
