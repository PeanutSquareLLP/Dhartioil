import { prisma } from "@repo/db";
import {
  auditHtml,
  parseInsightsSettings,
  resolveInsightsConfig,
  type ContentAudit,
  type InsightsHost,
  type InsightsSettings,
  type Metric,
} from "@peanutsquare/plugin-insights/server";

/**
 * Glue between the insights plugin and this CMS. Generic for every site:
 * settings live in the key/value `smm_settings` table (present on all branches,
 * MySQL or PostgreSQL), so no migration is needed.
 */
const SETTINGS_KEY = "plugin.insights.settings";

export async function loadInsightsSettings(): Promise<Partial<InsightsSettings> | null> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    if (!row?.value) return null;
    return parseInsightsSettings(JSON.parse(row.value) as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function saveInsightsSettings(input: Record<string, unknown>) {
  const value = JSON.stringify(parseInsightsSettings(input));
  await prisma.smmSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value },
    update: { value },
  });
}

export async function getInsightsConfig() {
  return resolveInsightsConfig(await loadInsightsSettings());
}

export function createInsightsHost(siteUrl: string): InsightsHost {
  return {
    async countFormSubmissions(w): Promise<Metric> {
      const [rows, previous] = await Promise.all([
        prisma.formSubmission.findMany({ where: { createdAt: { gte: w.start, lte: w.end } }, select: { createdAt: true } }),
        prisma.formSubmission.count({ where: { createdAt: { gte: w.prevStart, lte: w.prevEnd } } }),
      ]);
      const idx = new Map(w.days.map((d, i) => [d, i]));
      const series = w.days.map(() => 0);
      for (const r of rows) {
        const k = idx.get(r.createdAt.toISOString().slice(0, 10));
        if (k !== undefined) series[k] = (series[k] ?? 0) + 1;
      }
      return { current: rows.length, previous, series };
    },
    async loadContent(): Promise<ContentAudit> {
      const posts = await prisma.post.findMany({
        where: { status: "PUBLISHED" },
        select: { title: true, slug: true, seo: true, contentHtml: true },
        orderBy: { publishedAt: "desc" },
        take: 300,
      });
      return {
        posts: posts.map((p) => {
          const seo = (p.seo ?? {}) as { focusKeyword?: string; title?: string; description?: string };
          return {
            title: p.title,
            slug: p.slug,
            focusKeyword: seo.focusKeyword?.trim() ?? "",
            seoTitle: seo.title?.trim() ?? "",
            seoDescription: seo.description?.trim() ?? "",
            ...auditHtml(p.contentHtml ?? "", siteUrl),
          };
        }),
      };
    },
  };
}
