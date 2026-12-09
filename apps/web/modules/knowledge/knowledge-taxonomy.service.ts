import { prisma } from "@repo/db";
import { slugify } from "@/modules/post/slug-utils";

export async function ensureUniqueKnowledgeAppSlug(baseSlug: string, excludeId?: string): Promise<string> {
  const base = slugify(baseSlug) || "app";
  const whereOther = (slug: string) => (excludeId ? { slug, NOT: { id: excludeId } } : { slug });
  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.knowledgeApp.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export async function ensureUniqueKnowledgeSectionSlug(baseSlug: string, excludeId?: string): Promise<string> {
  const base = slugify(baseSlug) || "section";
  const whereOther = (slug: string) => (excludeId ? { slug, NOT: { id: excludeId } } : { slug });
  let candidate = base;
  let n = 2;
  for (;;) {
    const taken = await prisma.knowledgeSection.findFirst({
      where: whereOther(candidate),
      select: { id: true },
    });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export type AdminKnowledgeTaxonomyRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon?: string | null;
  parentId: string | null;
  parentName: string | null;
  articleCount: number;
  childCount: number;
};

export async function listKnowledgeAppsWithMeta(): Promise<AdminKnowledgeTaxonomyRow[]> {
  const rows = await prisma.knowledgeApp.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      parentId: true,
      parent: { select: { name: true } },
      _count: { select: { articles: true, children: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    icon: r.icon,
    parentId: r.parentId,
    parentName: r.parent?.name ?? null,
    articleCount: r._count.articles,
    childCount: r._count.children,
  }));
}

export async function listKnowledgeSectionsWithMeta(): Promise<AdminKnowledgeTaxonomyRow[]> {
  const rows = await prisma.knowledgeSection.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      parentId: true,
      parent: { select: { name: true } },
      _count: { select: { articles: true, children: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    parentId: r.parentId,
    parentName: r.parent?.name ?? null,
    articleCount: r._count.articles,
    childCount: r._count.children,
  }));
}

export async function getKnowledgeAppById(id: string) {
  return prisma.knowledgeApp.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, description: true, icon: true, parentId: true },
  });
}

export async function getKnowledgeSectionById(id: string) {
  return prisma.knowledgeSection.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, description: true, parentId: true },
  });
}

async function collectAppDescendants(rootId: string): Promise<Set<string>> {
  const out = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const cur = queue.shift()!;
    const children = await prisma.knowledgeApp.findMany({
      where: { parentId: cur },
      select: { id: true },
    });
    for (const c of children) {
      if (!out.has(c.id)) {
        out.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return out;
}

async function collectSectionDescendants(rootId: string): Promise<Set<string>> {
  const out = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const cur = queue.shift()!;
    const children = await prisma.knowledgeSection.findMany({
      where: { parentId: cur },
      select: { id: true },
    });
    for (const c of children) {
      if (!out.has(c.id)) {
        out.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return out;
}

export async function collectKnowledgeAppDescendantIds(rootId: string) {
  return collectAppDescendants(rootId);
}

export async function collectKnowledgeSectionDescendantIds(rootId: string) {
  return collectSectionDescendants(rootId);
}

export async function createKnowledgeApp(input: {
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  parentId?: string | null;
}): Promise<{ id: string }> {
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");
  const slug = await ensureUniqueKnowledgeAppSlug((input.slug?.trim() || slugify(name)) || name);
  const parentId = input.parentId?.trim() || null;
  if (parentId) {
    const p = await prisma.knowledgeApp.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent app not found");
  }
  return prisma.knowledgeApp.create({
    data: {
      name,
      slug,
      description: input.description?.trim() || null,
      icon: input.icon?.trim() || null,
      parentId,
    },
    select: { id: true },
  });
}

export async function updateKnowledgeApp(
  id: string,
  input: { name: string; slug?: string; description?: string; icon?: string; parentId?: string | null },
): Promise<void> {
  const existing = await getKnowledgeAppById(id);
  if (!existing) throw new Error("App not found");
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");

  let resolvedSlug = existing.slug;
  const slugInput = input.slug?.trim();
  if (slugInput !== undefined && slugInput !== existing.slug) {
    resolvedSlug = await ensureUniqueKnowledgeAppSlug(slugInput, id);
  }

  const parentId = input.parentId === undefined ? existing.parentId : input.parentId?.trim() || null;
  if (parentId) {
    if (parentId === id) throw new Error("App cannot be its own parent");
    const blocked = await collectAppDescendants(id);
    if (blocked.has(parentId)) throw new Error("Invalid parent (cannot nest under a descendant)");
    const p = await prisma.knowledgeApp.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent app not found");
  }

  await prisma.knowledgeApp.update({
    where: { id },
    data: {
      name,
      slug: resolvedSlug,
      description: input.description?.trim() || null,
      icon: input.icon?.trim() || null,
      parentId,
    },
  });
}

export async function deleteKnowledgeApp(id: string): Promise<void> {
  const childCount = await prisma.knowledgeApp.count({ where: { parentId: id } });
  if (childCount > 0) throw new Error("Remove or reassign child apps before deleting.");
  await prisma.knowledgeApp.delete({ where: { id } });
}

export async function createKnowledgeSection(input: {
  name: string;
  slug?: string;
  description?: string;
  parentId?: string | null;
}): Promise<{ id: string }> {
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");
  const slug = await ensureUniqueKnowledgeSectionSlug((input.slug?.trim() || slugify(name)) || name);
  const parentId = input.parentId?.trim() || null;
  if (parentId) {
    const p = await prisma.knowledgeSection.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent section not found");
  }
  return prisma.knowledgeSection.create({
    data: {
      name,
      slug,
      description: input.description?.trim() || null,
      parentId,
    },
    select: { id: true },
  });
}

export async function updateKnowledgeSection(
  id: string,
  input: { name: string; slug?: string; description?: string; parentId?: string | null },
): Promise<void> {
  const existing = await getKnowledgeSectionById(id);
  if (!existing) throw new Error("Section not found");
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");

  let resolvedSlug = existing.slug;
  const slugInput = input.slug?.trim();
  if (slugInput !== undefined && slugInput !== existing.slug) {
    resolvedSlug = await ensureUniqueKnowledgeSectionSlug(slugInput, id);
  }

  const parentId = input.parentId === undefined ? existing.parentId : input.parentId?.trim() || null;
  if (parentId) {
    if (parentId === id) throw new Error("Section cannot be its own parent");
    const blocked = await collectSectionDescendants(id);
    if (blocked.has(parentId)) throw new Error("Invalid parent (cannot nest under a descendant)");
    const p = await prisma.knowledgeSection.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) throw new Error("Parent section not found");
  }

  await prisma.knowledgeSection.update({
    where: { id },
    data: {
      name,
      slug: resolvedSlug,
      description: input.description?.trim() || null,
      parentId,
    },
  });
}

export async function deleteKnowledgeSection(id: string): Promise<void> {
  const childCount = await prisma.knowledgeSection.count({ where: { parentId: id } });
  if (childCount > 0) throw new Error("Remove or reassign child sections before deleting.");
  await prisma.knowledgeSection.delete({ where: { id } });
}
