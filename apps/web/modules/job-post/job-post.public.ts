import { unstable_cache } from "next/cache";
import { prisma, PublishStatus } from "@repo/db";
import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";

export type PublicCareerJob = {
  id: string;
  title: string;
  department: string;
  location: string;
  type: string;
  experience: string;
  description: string;
  requirements: string[];
};

function parseRequirements(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function toPublicCareerJob(row: {
  slug: string;
  title: string;
  department: string;
  location: string;
  type: string;
  experience: string;
  description: string;
  requirements: unknown;
}): PublicCareerJob {
  return {
    id: row.slug,
    title: row.title,
    department: row.department,
    location: row.location,
    type: row.type,
    experience: row.experience,
    description: sanitizeCmsHtml(row.description),
    requirements: parseRequirements(row.requirements),
  };
}

export const getPublishedJobPosts = unstable_cache(
  async (): Promise<PublicCareerJob[]> => {
    const rows = await prisma.jobPost.findMany({
      where: { status: PublishStatus.PUBLISHED },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      select: {
        slug: true,
        title: true,
        department: true,
        location: true,
        type: true,
        experience: true,
        description: true,
        requirements: true,
      },
    });
    return rows.map(toPublicCareerJob);
  },
  ["cms-published-job-posts"],
  { tags: ["job-posts"], revalidate: 60 },
);

export function getPublishedJobPostBySlug(slug: string) {
  return unstable_cache(
    async (): Promise<PublicCareerJob | null> => {
      const row = await prisma.jobPost.findFirst({
        where: { slug, status: PublishStatus.PUBLISHED },
        select: {
          slug: true,
          title: true,
          department: true,
          location: true,
          type: true,
          experience: true,
          description: true,
          requirements: true,
        },
      });
      return row ? toPublicCareerJob(row) : null;
    },
    ["cms-job-post", slug],
    { tags: ["job-posts", `job-post:${slug}`], revalidate: 60 },
  )();
}
