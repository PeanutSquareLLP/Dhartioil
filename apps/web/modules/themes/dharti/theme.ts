import type { Metadata, MetadataRoute } from "next";
import { prisma, PublishStatus } from "@repo/db";
import { cmsEnabled } from "@/lib/cms-enabled";
import type { SiteTheme } from "../types";
import { dhartiBrand } from "./brand";
import NotFoundPage from "./site/components/NotFoundPage";

export const dhartiTheme: SiteTheme = {
  id: "dharti",
  brand: dhartiBrand,
  NotFound: NotFoundPage,
  rootMetadata(baseUrl: string): Metadata {
    return {
      metadataBase: new URL(baseUrl),
      title: {
        default: dhartiBrand.siteName,
        template: "%s | Dharti Industries",
      },
      description:
        "Pure Saurashtra groundnut oil crafted in Gondal, Gujarat. Available in 1 L PET bottles, 5 L & 15 L jerry cans, and 15 L / 15 kg tins.",
      openGraph: {
        siteName: dhartiBrand.siteName,
        type: "website",
      },
    };
  },
  cookieBanner: {
    text: "We use essential cookies to improve your browsing experience.",
    policyHref: "/privacy-policy",
  },
  async sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const entries: MetadataRoute.Sitemap = [
      { url: baseUrl, lastModified: new Date() },
    ];
    if (!cmsEnabled) return entries;

    entries.push({ url: `${baseUrl}/blog`, lastModified: new Date() });
    try {
      const [posts, pages] = await Promise.all([
        prisma.post.findMany({
          where: { status: PublishStatus.PUBLISHED },
          select: { slug: true, updatedAt: true },
        }),
        prisma.page.findMany({
          where: { status: PublishStatus.PUBLISHED },
          select: { slug: true, updatedAt: true },
        }),
      ]);
      for (const p of posts) {
        entries.push({ url: `${baseUrl}/blog/${p.slug}`, lastModified: p.updatedAt });
      }
      for (const pg of pages) {
        entries.push({ url: `${baseUrl}/${pg.slug}`, lastModified: pg.updatedAt });
      }
    } catch {
      // DB may be offline during static build
    }
    return entries;
  },
  robots(): MetadataRoute.Robots {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    return {
      rules: [
        {
          userAgent: "*",
          allow: "/",
          disallow: ["/admin", "/api/"],
        },
      ],
      sitemap: `${baseUrl}/sitemap.xml`,
    };
  },
  async llmsTxt(): Promise<string> {
    return [
      `# ${dhartiBrand.siteName}`,
      "",
      "Pure Saurashtra groundnut oil crafted in Gondal, Gujarat.",
      "",
      "- Home: /",
      ...(cmsEnabled ? ["- Blog: /blog"] : []),
    ].join("\n");
  },
};
