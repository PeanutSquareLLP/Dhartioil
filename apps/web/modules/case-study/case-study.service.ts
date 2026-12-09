import { prisma, type Prisma, PublishStatus } from "@repo/db";
import type { CaseStudyCreateInput } from "./case-study.schema";
import type { z } from "zod";
import { caseStudyUpdateSchema } from "./case-study.schema";

type CaseStudyUpdateInput = z.infer<typeof caseStudyUpdateSchema>;

export async function listCaseStudiesAdmin() {
  return prisma.caseStudy.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, updatedAt: true },
  });
}

export async function getCaseStudyById(id: string) {
  return prisma.caseStudy.findUnique({ where: { id } });
}

export async function createCaseStudy(data: CaseStudyCreateInput) {
  const publishedAt = data.status === PublishStatus.PUBLISHED ? new Date() : null;
  return prisma.caseStudy.create({
    data: {
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt,
      contentHtml: data.contentHtml,
      status: data.status,
      publishedAt,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      ai: data.ai as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function updateCaseStudy(input: CaseStudyUpdateInput) {
  const { id, ...rest } = input;
  const existing = await prisma.caseStudy.findUnique({ where: { id } });
  if (!existing) throw new Error("Not found");

  const data: Prisma.CaseStudyUpdateInput = {};
  if (rest.title !== undefined) data.title = rest.title;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.excerpt !== undefined) data.excerpt = rest.excerpt;
  if (rest.contentHtml !== undefined) data.contentHtml = rest.contentHtml;
  if (rest.status !== undefined) {
    data.status = rest.status;
    if (rest.status === PublishStatus.PUBLISHED && !existing.publishedAt) {
      data.publishedAt = new Date();
    }
  }
  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.ai !== undefined) data.ai = rest.ai as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;

  return prisma.caseStudy.update({ where: { id }, data });
}

export async function deleteCaseStudy(id: string) {
  await prisma.caseStudy.delete({ where: { id } });
}
