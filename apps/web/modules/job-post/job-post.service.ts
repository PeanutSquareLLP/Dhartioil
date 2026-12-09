import { prisma, type Prisma } from "@repo/db";
import type { z } from "zod";
import type { JobPostCreateInput } from "./job-post.schema";
import { jobPostUpdateSchema } from "./job-post.schema";

type JobPostUpdateInput = z.infer<typeof jobPostUpdateSchema>;

export async function listJobPostsAdmin() {
  return prisma.jobPost.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      department: true,
      location: true,
      status: true,
      updatedAt: true,
    },
  });
}

export async function getJobPostById(id: string) {
  return prisma.jobPost.findUnique({ where: { id } });
}

export async function createJobPost(data: JobPostCreateInput) {
  return prisma.jobPost.create({
    data: {
      title: data.title,
      slug: data.slug,
      department: data.department,
      location: data.location,
      type: data.type,
      experience: data.experience,
      description: data.description,
      requirements: data.requirements as Prisma.InputJsonValue,
      sortOrder: data.sortOrder,
      status: data.status,
    },
  });
}

export async function updateJobPost(input: JobPostUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.JobPostUpdateInput = {};
  if (rest.title !== undefined) data.title = rest.title;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.department !== undefined) data.department = rest.department;
  if (rest.location !== undefined) data.location = rest.location;
  if (rest.type !== undefined) data.type = rest.type;
  if (rest.experience !== undefined) data.experience = rest.experience;
  if (rest.description !== undefined) data.description = rest.description;
  if (rest.requirements !== undefined) data.requirements = rest.requirements as Prisma.InputJsonValue;
  if (rest.sortOrder !== undefined) data.sortOrder = rest.sortOrder;
  if (rest.status !== undefined) data.status = rest.status;
  return prisma.jobPost.update({ where: { id }, data });
}

export async function updateJobPostStatus(id: string, status: JobPostUpdateInput["status"]) {
  if (!status) throw new Error("Status is required");
  return prisma.jobPost.update({
    where: { id },
    data: { status },
    select: { id: true, slug: true, status: true, title: true },
  });
}

export async function deleteJobPost(id: string) {
  await prisma.jobPost.delete({ where: { id } });
}
