import { prisma, type Prisma, PublishStatus } from "@repo/db";
import type { ServiceCreateInput } from "./service.schema";
import type { z } from "zod";
import { serviceUpdateSchema } from "./service.schema";

type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;

export async function listServicesAdmin() {
  return prisma.service.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, updatedAt: true },
  });
}

export async function getServiceById(id: string) {
  return prisma.service.findUnique({ where: { id } });
}

export async function createService(data: ServiceCreateInput) {
  return prisma.service.create({
    data: {
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      contentHtml: data.contentHtml,
      status: data.status,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      ai: data.ai as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function updateService(input: ServiceUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.ServiceUpdateInput = {};
  if (rest.title !== undefined) data.title = rest.title;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.summary !== undefined) data.summary = rest.summary;
  if (rest.contentHtml !== undefined) data.contentHtml = rest.contentHtml;
  if (rest.status !== undefined) data.status = rest.status;
  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.ai !== undefined) data.ai = rest.ai as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;
  return prisma.service.update({ where: { id }, data });
}

export async function deleteService(id: string) {
  await prisma.service.delete({ where: { id } });
}

export async function getPublishedServiceBySlug(slug: string) {
  return prisma.service.findFirst({
    where: { slug, status: PublishStatus.PUBLISHED },
  });
}
