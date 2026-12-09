"use server";

import * as fs from "fs";
import * as path from "path";
import { generateDraftContent, optimizeSeoContent, suggestFeaturedImageUrl } from "@repo/ai";
import { parseSeoDocument, scoreContentForAeo, scoreGeoHeuristic } from "@repo/seo-workbench";
import { auth } from "@/auth";
import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { autosavePostSchema, postCreateSchema, postUpdateSchema } from "./post.schema";
import * as postService from "./post.service";
import { listPostRevisionsSafe } from "./post-revision.service";
import { slugify } from "./slug-utils";

function logActionError(actionName: string, err: any, rawPayload?: unknown) {
  try {
    const logPath = path.join(process.cwd(), "action-errors.log");
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    const data = `\n[${new Date().toISOString()}] ACTION: ${actionName}\nPayload: ${JSON.stringify(rawPayload, null, 2)}\nError: ${msg}\n----------------------------------------\n`;
    fs.appendFileSync(logPath, data, "utf-8");
  } catch (e) {
    console.error("Failed to write to action-errors.log", e);
  }
  console.error(`[ACTION ERROR] ${actionName}:`, err);
}

function revalidatePostTags(slugs: string[]) {
  revalidateTags(["posts", ...slugs.filter(Boolean).map((s) => `post:${s}`)]);
}

export async function createPostAction(raw: unknown) {
  const session = await requirePermission("posts", "create");
  const data = postCreateSchema.parse(raw);
  const created = await postService.createPost(data, session.user.id);
  revalidatePostTags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updatePostAction(raw: unknown) {
  try {
    await requirePermission("posts", "update");
    const data = postUpdateSchema.parse(raw);
    const existing = await postService.getPostById(data.id);
    if (!existing) {
      throw new Error("Not found");
    }
    const updated = await postService.updatePost(data, (await auth())?.user?.id);
    revalidatePostTags([existing.slug, updated.slug].filter(Boolean));
    return { ok: true as const };
  } catch (err) {
    logActionError("updatePostAction", err, raw);
    throw err;
  }
}

export async function deletePostAction(id: string) {
  await requirePermission("posts", "delete");
  const existing = await postService.getPostById(id);
  if (!existing) return { ok: true as const };
  await postService.deletePost(id);
  revalidatePostTags([existing.slug]);
  return { ok: true as const };
}

export async function generateDraftAction(input: { title: string; body: string; excerpt?: string }) {
  await requirePermission("posts", "update");
  const html = await generateDraftContent({ title: input.title, body: input.body, excerpt: input.excerpt });
  return { html };
}

export async function autofillSeoAction(input: { postId?: string; contentHtml: string }) {
  await requirePermission("posts", "update");
  if (input.postId) {
    const post = await postService.getPostById(input.postId);
    if (!post) throw new Error("Not found");
    const current = parseSeoDocument(post.seo);
    const seo = await optimizeSeoContent(input.contentHtml, {
      title: current.title,
      description: current.description,
      ogImage: current.ogImage,
    });
    const merged = { ...current, ...seo };
    await postService.patchPostSeo(input.postId, merged);
    revalidatePostTags([post.slug]);
    return { seo: merged };
  }
  const seo = await optimizeSeoContent(input.contentHtml, null);
  return { seo };
}

export async function scoreAeoAction(input: { postId?: string; contentHtml: string }) {
  await requirePermission("posts", "update");
  const post = input.postId ? await postService.getPostById(input.postId) : null;
  const seoDoc = post ? parseSeoDocument(post.seo) : {};
  const score = scoreContentForAeo(input.contentHtml, seoDoc);
  const geo = scoreGeoHeuristic(input.contentHtml, seoDoc);
  if (input.postId) {
    if (!post) throw new Error("Not found");
    const prev = (post.ai as { aeo?: unknown; geo?: unknown } | null) ?? {};
    const ai = { ...prev, aeo: score, geo };
    await postService.patchPostAi(input.postId, ai);
    revalidatePostTags([post.slug]);
  }
  return { score };
}

export async function generateFeaturedImageAction(input: { title: string; excerpt?: string }) {
  await requirePermission("posts", "update");
  const url = await suggestFeaturedImageUrl({ title: input.title, excerpt: input.excerpt });
  return { url: url ?? "" };
}

/** Live preview of unique slug from title (WordPress-style suffix when taken). */
export async function suggestSlugFromTitleAction(input: { title: string; excludePostId?: string }) {
  await requirePermission("posts", "view");
  const base = slugify(input.title);
  const slug = await postService.ensureUniquePostSlug(base || "post", input.excludePostId);
  return { slug };
}

export async function autosavePostAction(raw: unknown) {
  try {
    const session = await requirePermission("posts", "update");
    const data = autosavePostSchema.parse(raw);
    await postService.autosavePostContent(data, session.user.id);
    return { ok: true as const };
  } catch (err) {
    logActionError("autosavePostAction", err, raw);
    throw err;
  }
}

export async function listPostRevisionsAction(postId: string) {
  await requirePermission("posts", "view");
  const revisions = await listPostRevisionsSafe(postId);
  return { revisions };
}

export async function restorePostRevisionAction(input: { postId: string; revisionId: string }) {
  const session = await requirePermission("posts", "update");
  const updated = await postService.applyPostRevisionSnapshot(input.postId, input.revisionId, session.user.id);
  revalidatePostTags([updated.slug]);
  return { ok: true as const };
}

export async function deletePostsAction(ids: string[]) {
  await requirePermission("posts", "delete");
  const deletedSlugs: string[] = [];
  for (const id of ids) {
    const existing = await postService.getPostById(id);
    if (existing) {
      await postService.deletePost(id);
      if (existing.slug) {
        deletedSlugs.push(existing.slug);
      }
    }
  }
  revalidatePostTags(deletedSlugs);
  return { ok: true as const };
}
