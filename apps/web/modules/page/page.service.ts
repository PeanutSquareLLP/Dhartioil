import { prisma, type Prisma } from "@repo/db";
import type { PageCreateInput } from "./page.schema";
import type { z } from "zod";
import { pageUpdateSchema } from "./page.schema";

type PageUpdateInput = z.infer<typeof pageUpdateSchema>;

export async function listPagesAdmin() {
  return prisma.page.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, updatedAt: true },
  });
}

export async function getPageById(id: string) {
  return prisma.page.findUnique({ where: { id } });
}

export async function createPage(data: PageCreateInput) {
  return prisma.page.create({
    data: {
      title: data.title,
      slug: data.slug,
      contentHtml: data.contentHtml,
      status: data.status,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      ai: data.ai as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function updatePage(input: PageUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.PageUpdateInput = {};
  if (rest.title !== undefined) data.title = rest.title;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.contentHtml !== undefined) data.contentHtml = rest.contentHtml;
  if (rest.status !== undefined) data.status = rest.status;
  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.ai !== undefined) data.ai = rest.ai as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;
  return prisma.page.update({ where: { id }, data });
}

export async function deletePage(id: string) {
  await prisma.page.delete({ where: { id } });
}

export async function deletePages(ids: string[]) {
  const existing = await prisma.page.findMany({
    where: { id: { in: ids } },
    select: { id: true, slug: true },
  });
  if (existing.length === 0) return [];
  await prisma.page.deleteMany({
    where: { id: { in: existing.map((p) => p.id) } },
  });
  return existing.map((p) => p.slug);
}
