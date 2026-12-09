import { unstable_cache } from "next/cache";
import { prisma, PublishStatus } from "@repo/db";

export function getPublishedPageBySlug(slug: string) {
  return unstable_cache(
    async () =>
      prisma.page.findFirst({
        where: { slug, status: PublishStatus.PUBLISHED },
      }),
    ["cms-page", slug],
    { tags: ["pages", `page:${slug}`], revalidate: 60 },
  )();
}
