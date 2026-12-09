/**
 * One-shot import of SAS knowledge JSON into Prisma.
 * Downloads / copies images into public/uploads, registers MediaAsset rows,
 * and stores only local `/uploads/...` paths (never live site URLs).
 *
 * Idempotent by slug. Run from apps/web:
 *   bun run migrate:knowledge
 *   or: npx tsx scripts/migrate-knowledge.ts
 *
 * Optional: SAS_LOCAL_UPLOADS=E:\SAS\uploads (default) — copy from local dump before HTTP.
 */
import { config as loadEnv } from "dotenv";
import fs from "fs";
import path from "path";
import { JSDOM } from "jsdom";
import { prisma, PublishStatus, type Prisma } from "@repo/db";
import {
  getWebPublicDir,
  saveUploadBuffer,
  uniqueUploadPath,
} from "../lib/media-upload-path";
import {
  calculateReadingTime,
  extractHeadings,
  sanitizeKnowledgeHtml,
} from "../modules/knowledge/knowledge-utils";

const repoRoot = path.resolve(process.cwd(), "../..");
for (const name of [".env", ".env.local"]) {
  const file = path.join(repoRoot, name);
  if (fs.existsSync(file)) {
    loadEnv({ path: file, override: name === ".env.local" });
  }
}

const SAS_UPLOADS_ORIGIN =
  process.env.SAS_UPLOADS_ORIGIN?.trim() ||
  "https://sas.peanutsquare.com/wp-content/uploads/";
const LOCAL_SAS_UPLOADS =
  process.env.SAS_LOCAL_UPLOADS?.trim() || "E:\\SAS\\uploads";

type JsonApp = {
  id: number;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
};

type JsonSection = {
  id: number;
  name: string;
  slug: string;
  description?: string;
};

type JsonArticle = {
  id: number;
  slug: string;
  title: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string | null;
  images?: string[];
  apps?: { slug: string }[];
  sections?: { slug: string }[];
  primaryApp?: { slug: string } | null;
  primarySection?: { slug: string } | null;
  date?: string;
  modified?: string;
  readingTime?: string;
  headings?: unknown;
};

const DATA_DIR = path.join(
  process.cwd(),
  "modules",
  "themes",
  "peanutsquare",
  "sas",
  "data",
);

/** Cache: any source URL / path → local public `/uploads/...` URL */
const mediaCache = new Map<string, string>();

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function loadJson<T>(file: string): Promise<T> {
  const raw = await fs.promises.readFile(path.join(DATA_DIR, file), "utf-8");
  return JSON.parse(raw) as T;
}

function fixKnownFilename(value: string): string {
  return value.replace(/Dealers-Opportunities\.png/g, "CRM-Opportunity-Management.png");
}

/** Normalize live / legacy URLs to a local-style path before extracting YYYY/MM/file. */
function normalizeMediaSource(raw: string): string {
  return fixKnownFilename(raw.trim())
    .replace(
      /https?:\/\/(?:www\.)?peanutsquare\.com\/wp-content\/uploads\/2024\/08\//gi,
      "/uploads/2024/11/",
    )
    .replace(
      /https?:\/\/(?:sas\.|www\.)?peanutsquare\.com\/wp-content\/uploads\//gi,
      "/uploads/",
    )
    .replace(/\/sas\/uploads\//gi, "/uploads/");
}

/** Extract `YYYY/MM/filename` from WP / SAS / local upload URLs. */
function extractUploadsRel(raw: string): string | null {
  const value = normalizeMediaSource(raw);
  if (!value) return null;
  const match =
    value.match(/(?:\/uploads\/|wp-content\/uploads\/)(\d{4}\/\d{2}\/[^?"'#\s]+)/i) ||
    value.match(/\/sas\/uploads\/(\d{4}\/\d{2}\/[^?"'#\s]+)/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function publicUrlFromRel(rel: string): string {
  return `/uploads/${rel.replace(/^\/+/, "")}`;
}

function remoteUrlFromRel(rel: string): string {
  const base = SAS_UPLOADS_ORIGIN.endsWith("/")
    ? SAS_UPLOADS_ORIGIN
    : `${SAS_UPLOADS_ORIGIN}/`;
  return `${base}${rel.replace(/^\/+/, "")}`;
}

function diskPathFromRel(rel: string): string {
  return path.join(getWebPublicDir(), "uploads", ...rel.split("/"));
}

function guessMime(fileName: string, headerMime?: string | null): string {
  if (headerMime && headerMime.startsWith("image/")) return headerMime.split(";")[0]!.trim();
  const ext = path.extname(fileName).toLowerCase();
  switch (ext) {
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".svg":
      return "image/svg+xml";
    case ".jpg":
    case ".jpeg":
    default:
      return "image/jpeg";
  }
}

async function fetchWithRetry(
  url: string,
  retries = 4,
  backoff = 800,
): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      // Don't retry permanent failures (404, 410, 4xx except 429)
      if (res.status === 429 || res.status === 503 || res.status >= 500) {
        if (i === retries - 1) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`);
        }
        await delay(backoff);
        backoff *= 2;
        continue;
      }
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Fatal HTTP client errors — do not retry
      if (/^HTTP 4\d\d /.test(message) && !message.startsWith("HTTP 429")) {
        throw error;
      }
      if (i === retries - 1) throw error;
      await delay(backoff);
      backoff *= 1.5;
    }
  }
  throw new Error(`Failed to fetch ${url}`);
}

async function registerMediaAsset(opts: {
  publicUrl: string;
  diskPath: string;
  originalName: string;
  mime: string;
  sizeBytes: number;
  alt?: string;
  title?: string;
}): Promise<void> {
  await prisma.mediaAsset.upsert({
    where: { url: opts.publicUrl },
    create: {
      url: opts.publicUrl,
      mime: opts.mime,
      sizeBytes: opts.sizeBytes,
      originalName: opts.originalName,
      alt: opts.alt || opts.originalName,
      title: opts.title || opts.originalName,
    },
    update: {
      mime: opts.mime,
      sizeBytes: opts.sizeBytes,
      ...(opts.alt ? { alt: opts.alt } : {}),
      ...(opts.title ? { title: opts.title } : {}),
    },
  });
}

/**
 * Ensure image bytes exist under public/uploads and a MediaAsset row exists.
 * Preference: existing local file → copy from SAS dump → download from SAS origin.
 * Always returns a local `/uploads/...` URL (or null on failure).
 */
async function ensureLocalImage(
  source: string,
  alt = "",
  title = "",
): Promise<string | null> {
  const trimmed = normalizeMediaSource(source);
  if (!trimmed) return null;

  const cached = mediaCache.get(trimmed) ?? mediaCache.get(source.trim());
  if (cached) return cached;

  const rel = extractUploadsRel(trimmed);

  // Preserve WordPress YYYY/MM/filename layout when possible
  if (rel) {
    const publicUrl = publicUrlFromRel(rel);
    const diskPath = diskPathFromRel(rel);
    const originalName = path.basename(rel);

    if (fs.existsSync(diskPath)) {
      const stat = await fs.promises.stat(diskPath);
      await registerMediaAsset({
        publicUrl,
        diskPath,
        originalName,
        mime: guessMime(originalName),
        sizeBytes: stat.size,
        alt,
        title,
      });
      mediaCache.set(trimmed, publicUrl);
      return publicUrl;
    }

    const dumpPath = path.join(LOCAL_SAS_UPLOADS, ...rel.split("/"));
    if (fs.existsSync(dumpPath)) {
      await fs.promises.mkdir(path.dirname(diskPath), { recursive: true });
      await fs.promises.copyFile(dumpPath, diskPath);
      const stat = await fs.promises.stat(diskPath);
      await registerMediaAsset({
        publicUrl,
        diskPath,
        originalName,
        mime: guessMime(originalName),
        sizeBytes: stat.size,
        alt,
        title,
      });
      console.log(`[Media] Copied from local dump: ${publicUrl}`);
      mediaCache.set(trimmed, publicUrl);
      return publicUrl;
    }

    try {
      const remote = remoteUrlFromRel(rel);
      console.log(`[Media] Downloading: ${remote}`);
      const res = await fetchWithRetry(remote);
      const buffer = Buffer.from(await res.arrayBuffer());
      await fs.promises.mkdir(path.dirname(diskPath), { recursive: true });
      await saveUploadBuffer(diskPath, buffer);
      await registerMediaAsset({
        publicUrl,
        diskPath,
        originalName,
        mime: guessMime(originalName, res.headers.get("content-type")),
        sizeBytes: buffer.length,
        alt,
        title,
      });
      console.log(`[Media] Saved: ${publicUrl}`);
      mediaCache.set(trimmed, publicUrl);
      return publicUrl;
    } catch (error) {
      console.error(`[Media] Failed for ${trimmed}:`, error);
      return null;
    }
  }

  // Non-standard remote URL — fall back to dated uniqueUploadPath like blog migrate
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      console.log(`[Media] Downloading (unique path): ${trimmed}`);
      const res = await fetchWithRetry(trimmed);
      const buffer = Buffer.from(await res.arrayBuffer());
      const originalName = path.basename(new URL(trimmed).pathname) || "image.jpg";
      const { diskPath, publicUrl } = await uniqueUploadPath(originalName);
      await saveUploadBuffer(diskPath, buffer);
      await registerMediaAsset({
        publicUrl,
        diskPath,
        originalName,
        mime: guessMime(originalName, res.headers.get("content-type")),
        sizeBytes: buffer.length,
        alt,
        title,
      });
      console.log(`[Media] Saved: ${publicUrl}`);
      mediaCache.set(trimmed, publicUrl);
      return publicUrl;
    } catch (error) {
      console.error(`[Media] Failed for ${trimmed}:`, error);
      return null;
    }
  }

  // Already a local path we don't recognize — keep as-is if file exists
  if (trimmed.startsWith("/")) {
    const diskPath = path.join(getWebPublicDir(), trimmed.replace(/^\//, ""));
    if (fs.existsSync(diskPath)) {
      mediaCache.set(trimmed, trimmed);
      return trimmed;
    }
  }

  return null;
}

async function rewriteSrcset(value: string): Promise<string> {
  const parts = value.split(",").map((p) => p.trim()).filter(Boolean);
  const next: string[] = [];
  for (const part of parts) {
    const [url, descriptor] = part.split(/\s+/, 2);
    if (!url) continue;
    const local = await ensureLocalImage(url);
    if (local) {
      next.push(descriptor ? `${local} ${descriptor}` : local);
    }
  }
  return next.join(", ");
}

/** Download inline images and rewrite src/srcset/href to local `/uploads/...` only. */
async function localizeHtmlImages(html: string): Promise<string> {
  if (!html) return "";
  const dom = new JSDOM(`<body>${html}</body>`);
  const doc = dom.window.document;

  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const src = img.getAttribute("src");
    if (src) {
      const local = await ensureLocalImage(
        src,
        img.getAttribute("alt") || "",
        img.getAttribute("title") || "",
      );
      if (local) img.setAttribute("src", local);
    }

    const srcset = img.getAttribute("srcset");
    if (srcset) {
      const localized = await rewriteSrcset(srcset);
      if (localized) img.setAttribute("srcset", localized);
      else img.removeAttribute("srcset");
    }
  }

  for (const el of Array.from(doc.querySelectorAll("[href]"))) {
    const href = el.getAttribute("href");
    if (!href) continue;
    if (
      /uploads|wp-content\/uploads/i.test(href) &&
      /\.(png|jpe?g|gif|webp|svg)(\?|#|$)/i.test(href)
    ) {
      const local = await ensureLocalImage(href);
      if (local) el.setAttribute("href", local);
    }
  }

  return doc.body.innerHTML;
}

async function localizeFeaturedImage(raw: string | null | undefined): Promise<string | null> {
  if (!raw) return null;
  return ensureLocalImage(raw);
}

async function main() {
  console.log("[migrate-knowledge] Loading JSON…");
  console.log(`[migrate-knowledge] Local SAS dump: ${LOCAL_SAS_UPLOADS}`);
  console.log(`[migrate-knowledge] Download origin: ${SAS_UPLOADS_ORIGIN}`);

  const [apps, sections, articles] = await Promise.all([
    loadJson<JsonApp[]>("raw-knowledge-apps.json"),
    loadJson<JsonSection[]>("raw-knowledge-sections.json"),
    loadJson<JsonArticle[]>("raw-knowledge.json"),
  ]);

  const appIdBySlug = new Map<string, string>();
  const sectionIdBySlug = new Map<string, string>();

  console.log(`[migrate-knowledge] Upserting ${apps.length} apps…`);
  for (const app of apps) {
    const row = await prisma.knowledgeApp.upsert({
      where: { slug: app.slug },
      create: {
        name: app.name,
        slug: app.slug,
        description: app.description || null,
        icon: app.icon || null,
      },
      update: {
        name: app.name,
        description: app.description || null,
        icon: app.icon || null,
      },
      select: { id: true, slug: true },
    });
    appIdBySlug.set(row.slug, row.id);
  }

  console.log(`[migrate-knowledge] Upserting ${sections.length} sections…`);
  for (const section of sections) {
    const row = await prisma.knowledgeSection.upsert({
      where: { slug: section.slug },
      create: {
        name: section.name,
        slug: section.slug,
        description: section.description || null,
      },
      update: {
        name: section.name,
        description: section.description || null,
      },
      select: { id: true, slug: true },
    });
    sectionIdBySlug.set(row.slug, row.id);
  }

  console.log(`[migrate-knowledge] Upserting ${articles.length} articles (local media)…`);
  let created = 0;
  let updated = 0;
  let mediaOk = 0;
  let mediaFail = 0;

  for (let i = 0; i < articles.length; i++) {
    const article = articles[i]!;
    console.log(
      `[migrate-knowledge] (${i + 1}/${articles.length}) ${article.slug}`,
    );

    // Strip TOC / empty nodes and rewrite any live URLs → /uploads/ paths first
    let contentHtml = sanitizeKnowledgeHtml(article.content ?? "");
    contentHtml = await localizeHtmlImages(contentHtml);

    // Also pull explicit images[] into the media library (deduped via cache)
    for (const imageUrl of article.images ?? []) {
      const local = await ensureLocalImage(imageUrl);
      if (local) mediaOk += 1;
      else mediaFail += 1;
    }

    const featuredRaw =
      article.featuredImage ||
      (Array.isArray(article.images) && article.images[0] ? article.images[0] : null);
    const featuredImageUrl = await localizeFeaturedImage(featuredRaw);

    const headings =
      Array.isArray(article.headings) && article.headings.length
        ? article.headings
        : extractHeadings(contentHtml);
    const readingTime = article.readingTime || calculateReadingTime(contentHtml);

    const appIds = (article.apps ?? [])
      .map((a) => appIdBySlug.get(a.slug))
      .filter((id): id is string => Boolean(id));
    const sectionIds = (article.sections ?? [])
      .map((s) => sectionIdBySlug.get(s.slug))
      .filter((id): id is string => Boolean(id));

    const primaryAppId =
      (article.primaryApp?.slug && appIdBySlug.get(article.primaryApp.slug)) ||
      appIds[0] ||
      null;
    const primarySectionId =
      (article.primarySection?.slug &&
        sectionIdBySlug.get(article.primarySection.slug)) ||
      sectionIds[0] ||
      null;

    const publishedAt = article.date ? new Date(article.date) : new Date();
    const updatedAt = article.modified ? new Date(article.modified) : publishedAt;

    const existing = await prisma.knowledgeArticle.findUnique({
      where: { slug: article.slug },
      select: { id: true },
    });

    const data = {
      title: article.title,
      excerpt: article.excerpt || null,
      contentHtml,
      status: PublishStatus.PUBLISHED,
      publishedAt,
      featuredImageUrl,
      readingTime,
      headings: headings as Prisma.InputJsonValue,
      primaryAppId,
      primarySectionId,
    };

    let articleId: string;
    if (existing) {
      await prisma.knowledgeArticle.update({
        where: { id: existing.id },
        data: { ...data, updatedAt },
      });
      articleId = existing.id;
      updated += 1;
    } else {
      const createdRow = await prisma.knowledgeArticle.create({
        data: {
          slug: article.slug,
          ...data,
          createdAt: publishedAt,
          updatedAt,
        },
      });
      articleId = createdRow.id;
      created += 1;
    }

    await prisma.knowledgeArticleApp.deleteMany({ where: { articleId } });
    if (appIds.length) {
      await prisma.knowledgeArticleApp.createMany({
        data: appIds.map((appId) => ({ articleId, appId })),
        skipDuplicates: true,
      });
    }

    await prisma.knowledgeArticleSection.deleteMany({ where: { articleId } });
    if (sectionIds.length) {
      await prisma.knowledgeArticleSection.createMany({
        data: sectionIds.map((sectionId) => ({ articleId, sectionId })),
        skipDuplicates: true,
      });
    }
  }

  console.log(
    `[migrate-knowledge] Done. Created ${created}, updated ${updated}. Media cache size=${mediaCache.size} (extra images[] ok=${mediaOk} fail=${mediaFail}).`,
  );
}

main()
  .catch((err) => {
    console.error("[migrate-knowledge] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
