import type { MetadataRoute } from "next";
import { prisma, PublishStatus } from "@repo/db";
import { jobPageUrl, loadGoogleJobsSettings } from "@/lib/plugins/google-jobs-host";

/** Published job pages with lastmod, when the google-jobs plugin is on. Never throws. */
export async function getGoogleJobsSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const settings = await loadGoogleJobsSettings();
    if (!settings.enabled) return [];
    const rows = await prisma.jobPost.findMany({
      where: { status: PublishStatus.PUBLISHED },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      select: { slug: true, updatedAt: true },
    });
    return rows.map((r) => ({
      url: jobPageUrl(r.slug),
      lastModified: r.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));
  } catch (e) {
    console.error("[sitemap] failed to load job posts", e);
    return [];
  }
}
