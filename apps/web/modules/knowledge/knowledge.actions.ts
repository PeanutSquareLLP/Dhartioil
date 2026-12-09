"use server";

import { generateDraftContent, optimizeSeoContent, suggestFeaturedImageUrl } from "@repo/ai";
import { parseSeoDocument, scoreContentForAeo, scoreGeoHeuristic } from "@repo/seo-workbench";
import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { knowledgeArticleCreateSchema, knowledgeArticleUpdateSchema } from "./knowledge.schema";
import * as svc from "./knowledge.service";
import { slugify } from "@/modules/post/slug-utils";

function revalidateKnowledge(slugs: string[]) {
  revalidateTags(["knowledge", ...slugs.filter(Boolean).map((s) => `knowledge:${s}`)]);
}

export async function createKnowledgeArticleAction(raw: unknown) {
  const session = await requirePermission("knowledge", "create");
  const data = knowledgeArticleCreateSchema.parse(raw);
  const created = await svc.createKnowledgeArticle(data, session.user.id);
  revalidateKnowledge([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updateKnowledgeArticleAction(raw: unknown) {
  const session = await requirePermission("knowledge", "update");
  const data = knowledgeArticleUpdateSchema.parse(raw);
  const existing = await svc.getKnowledgeArticleById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateKnowledgeArticle(data, session.user.id);
  revalidateKnowledge([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deleteKnowledgeArticleAction(id: string) {
  await requirePermission("knowledge", "delete");
  const existing = await svc.getKnowledgeArticleById(id);
  if (!existing) return { ok: true as const };
  await svc.deleteKnowledgeArticle(id);
  revalidateKnowledge([existing.slug]);
  return { ok: true as const };
}

export async function suggestKnowledgeSlugAction(input: { title: string; excludeId?: string }) {
  await requirePermission("knowledge", "view");
  const base = slugify(input.title);
  const slug = await svc.ensureUniqueKnowledgeArticleSlug(base || "article", input.excludeId);
  return { slug };
}

export async function generateKnowledgeDraftAction(input: { title: string; body: string; excerpt?: string }) {
  await requirePermission("knowledge", "update");
  const html = await generateDraftContent({ title: input.title, body: input.body, excerpt: input.excerpt });
  return { html };
}

export async function autofillKnowledgeSeoAction(input: { articleId?: string; contentHtml: string }) {
  await requirePermission("knowledge", "update");
  if (input.articleId) {
    const article = await svc.getKnowledgeArticleById(input.articleId);
    if (!article) throw new Error("Not found");
    const current = parseSeoDocument(article.seo);
    const seo = await optimizeSeoContent(input.contentHtml, {
      title: current.title,
      description: current.description,
      ogImage: current.ogImage,
    });
    const merged = { ...current, ...seo };
    await svc.patchKnowledgeSeo(input.articleId, merged);
    revalidateKnowledge([article.slug]);
    return { seo: merged };
  }
  const seo = await optimizeSeoContent(input.contentHtml, null);
  return { seo };
}

export async function scoreKnowledgeAeoAction(input: { articleId?: string; contentHtml: string }) {
  await requirePermission("knowledge", "view");
  const article = input.articleId ? await svc.getKnowledgeArticleById(input.articleId) : null;
  const seoDoc = article ? parseSeoDocument(article.seo) : {};
  const score = scoreContentForAeo(input.contentHtml, seoDoc);
  const geo = scoreGeoHeuristic(input.contentHtml, seoDoc);
  return { score, geo };
}

export async function generateKnowledgeFeaturedImageAction(input: { title: string; excerpt?: string }) {
  await requirePermission("knowledge", "update");
  const url = await suggestFeaturedImageUrl({ title: input.title, excerpt: input.excerpt });
  return { url: url ?? "" };
}
