import { unstable_cache } from "next/cache";
import { prisma, PublishStatus } from "@repo/db";

export const getPublishedClients = unstable_cache(
  async () =>
    prisma.client.findMany({
      where: { status: PublishStatus.PUBLISHED },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, slug: true, logoUrl: true, website: true, updatedAt: true },
    }),
  ["cms-published-clients"],
  { tags: ["clients"], revalidate: 60 },
);

export function getPublishedClientBySlug(slug: string) {
  return unstable_cache(
    async () =>
      prisma.client.findFirst({
        where: { slug, status: PublishStatus.PUBLISHED },
      }),
    ["cms-client", slug],
    { tags: ["clients", `client:${slug}`], revalidate: 60 },
  )();
}
