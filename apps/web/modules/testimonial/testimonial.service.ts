import { prisma, type Prisma } from "@repo/db";
import type { TestimonialCreateInput } from "./testimonial.schema";
import type { z } from "zod";
import { testimonialUpdateSchema } from "./testimonial.schema";

type TestimonialUpdateInput = z.infer<typeof testimonialUpdateSchema>;

export async function listTestimonialsAdmin() {
  return prisma.testimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    select: { id: true, author: true, company: true, status: true, updatedAt: true, quote: true },
  });
}

export async function getTestimonialById(id: string) {
  return prisma.testimonial.findUnique({ where: { id } });
}

export async function createTestimonial(data: TestimonialCreateInput) {
  return prisma.testimonial.create({
    data: {
      quote: data.quote,
      author: data.author,
      role: data.role,
      company: data.company,
      sortOrder: data.sortOrder,
      status: data.status,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      ai: data.ai as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function updateTestimonial(input: TestimonialUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.TestimonialUpdateInput = {};
  if (rest.quote !== undefined) data.quote = rest.quote;
  if (rest.author !== undefined) data.author = rest.author;
  if (rest.role !== undefined) data.role = rest.role;
  if (rest.company !== undefined) data.company = rest.company;
  if (rest.sortOrder !== undefined) data.sortOrder = rest.sortOrder;
  if (rest.status !== undefined) data.status = rest.status;
  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.ai !== undefined) data.ai = rest.ai as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;
  return prisma.testimonial.update({ where: { id }, data });
}

export async function deleteTestimonial(id: string) {
  await prisma.testimonial.delete({ where: { id } });
}
