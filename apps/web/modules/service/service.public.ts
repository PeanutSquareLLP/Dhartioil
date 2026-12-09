import { unstable_cache } from "next/cache";
import { prisma, PublishStatus } from "@repo/db";

export const getPublishedServices = unstable_cache(
  async () =>
    prisma.service.findMany({
      where: { status: PublishStatus.PUBLISHED },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, slug: true, summary: true, updatedAt: true },
    }),
  ["cms-published-services"],
  { tags: ["services"], revalidate: 60 },
);

export function getPublishedServiceBySlug(slug: string) {
  return unstable_cache(
    async () =>
      prisma.service.findFirst({
        where: { slug, status: PublishStatus.PUBLISHED },
      }),
    ["cms-service", slug],
    { tags: ["services", `service:${slug}`], revalidate: 60 },
  )();
}
