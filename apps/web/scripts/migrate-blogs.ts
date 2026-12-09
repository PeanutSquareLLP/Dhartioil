/**
 * Bulk-import WordPress blog posts into Prisma via the WP REST API.
 * Downloads featured/inline images into public/uploads and registers MediaAsset rows.
 *
 * Idempotent via scratch/migration_cache.json + existing slugs. Run from apps/web:
 *   bun run migrate:blogs
 *   or: bun scripts/migrate-blogs.ts
 *
 * Optional: WP_SITE_URL=https://sas.peanutsquare.com (default)
 */
import { config as loadEnv } from "dotenv";
import { existsSync } from "fs";
import { prisma, PublishStatus } from "@repo/db";
import { JSDOM } from "jsdom";
import fs from "fs/promises";
import path from "path";
import { uniqueUploadPath, saveUploadBuffer } from "../lib/media-upload-path";

const repoRoot = path.resolve(process.cwd(), "../..");
for (const name of [".env", ".env.local"]) {
  const file = path.join(repoRoot, name);
  if (existsSync(file)) {
    loadEnv({ path: file, override: name === ".env.local" });
  }
}

// Configuration
const WP_SITE_URL = process.env.WP_SITE_URL?.trim() || "https://sas.peanutsquare.com";
const POSTS_PER_PAGE = 50;
const CACHE_FILE_PATH = path.join(process.cwd(), "scratch", "migration_cache.json");

/** Rewrite legacy peanutsquare.com media URLs to the configured WP origin for downloads. */
function normalizeWpMediaUrl(remoteUrl: string): string {
  const trimmed = remoteUrl.trim();
  if (!trimmed) return trimmed;

  try {
    const url = new URL(trimmed);
    const isPeanutsquareHost =
      url.hostname === "peanutsquare.com" ||
      url.hostname.endsWith(".peanutsquare.com");
    const isUploadPath =
      url.pathname.includes("/wp-content/uploads") || url.pathname.startsWith("/uploads/");

    if (!isPeanutsquareHost || !isUploadPath) return trimmed;

    const wpOrigin = new URL(WP_SITE_URL).origin;
    if (url.origin === wpOrigin) return trimmed;

    return `${wpOrigin}${url.pathname}${url.search}`;
  } catch {
    return trimmed;
  }
}

// Helper interface for local sync cache
interface MigrationCache {
  categories: Record<number, string>; // WP Category ID -> Next.js Category CUID
  tags: Record<number, string>;       // WP Tag ID -> Next.js Tag CUID
  media: Record<string, string>;      // WP Remote Image URL -> Next.js Local Public URL
  posts: Record<number, string>;      // WP Post ID -> Next.js Post CUID
}

let cache: MigrationCache = {
  categories: {},
  tags: {},
  media: {},
  posts: {},
};

// Load cache from disk if it exists
async function loadCache() {
  try {
    const data = await fs.readFile(CACHE_FILE_PATH, "utf-8");
    cache = JSON.parse(data);
    console.log(`[Cache] Loaded migration cache from ${CACHE_FILE_PATH}`);
  } catch {
    console.log("[Cache] No existing cache found. Initializing new cache.");
    await fs.mkdir(path.dirname(CACHE_FILE_PATH), { recursive: true });
  }
}

// Save cache to disk
async function saveCache() {
  try {
    await fs.writeFile(CACHE_FILE_PATH, JSON.stringify(cache, null, 2), "utf-8");
  } catch (error) {
    console.error("[Cache] Failed to save cache to disk:", error);
  }
}

// Decode HTML Entities using JSDOM
function decodeHtml(htmlStr: string): string {
  if (!htmlStr) return "";
  const dom = new JSDOM(`<body>${htmlStr}</body>`);
  return dom.window.document.body.textContent || "";
}

// Delay helper for rate limiting
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetch with retry and exponential backoff
async function fetchWithRetry(url: string, options = {}, retries = 5, backoff = 1000): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
      if (res.status === 429) {
        console.warn(`[API] Rate limited (429) on ${url}. Retrying in ${backoff * 2}ms...`);
        await delay(backoff);
        backoff *= 2;
        continue;
      }
      throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
    } catch (error) {
      if (i === retries - 1) throw error;
      console.warn(`[API] Fetch failed for ${url} (Attempt ${i + 1}/${retries}). Retrying...`);
      await delay(backoff);
      backoff *= 1.5;
    }
  }
  throw new Error(`Failed to fetch ${url} after ${retries} retries`);
}

// Download remote image, save locally and create MediaAsset row
async function downloadImageAndRegister(remoteUrl: string, altText = "", titleText = ""): Promise<string | null> {
  const normalizedUrl = normalizeWpMediaUrl(remoteUrl);
  if (!normalizedUrl) return null;

  if (normalizedUrl !== remoteUrl.trim()) {
    console.log(`[Media] Rewrote image host: ${remoteUrl.trim()} -> ${normalizedUrl}`);
  }

  // Check cache first to see what the local URL should be
  const cachedUrl = cache.media[normalizedUrl] ?? cache.media[remoteUrl.trim()];
  if (cachedUrl) {
    // Check if the file actually exists on disk
    const diskPath = path.join(process.cwd(), "apps", "web", "public", cachedUrl);
    try {
      await fs.access(diskPath);
      // File exists! Safe to return cached path
      return cachedUrl;
    } catch {
      // File is missing from disk! We must download it again below
      console.log(`[Media] Cached image ${cachedUrl} is missing from disk. Redownloading...`);
    }
  }

  try {
    console.log(`[Media] Downloading remote image: ${normalizedUrl}`);
    const res = await fetchWithRetry(normalizedUrl);
    const contentType = res.headers.get("content-type") || "image/jpeg";
    const buffer = Buffer.from(await res.arrayBuffer());

    // Deduce original filename from URL path
    const urlPath = new URL(normalizedUrl).pathname;
    const originalName = path.basename(urlPath) || "image.jpg";

    // Write file using standard uniqueUploadPath utility
    const { diskPath, publicUrl } = await uniqueUploadPath(originalName);
    await saveUploadBuffer(diskPath, buffer);

    // Register inside PostgreSQL MediaAsset database
    const asset = await prisma.mediaAsset.upsert({
      where: { url: publicUrl },
      create: {
        url: publicUrl,
        mime: contentType,
        sizeBytes: buffer.length,
        originalName,
        alt: altText || originalName,
        title: titleText || originalName,
      },
      update: {},
    });

    console.log(`[Media] Saved and registered: ${publicUrl}`);
    cache.media[normalizedUrl] = publicUrl;
    await saveCache();
    return publicUrl;
  } catch (error) {
    console.error(`[Media] Failed to download or save image ${remoteUrl}:`, error);
    return null;
  }
}

// Parse post HTML body, download inline images, and rewrite image src urls
async function processInlineImagesAndHtml(rawHtml: string): Promise<string> {
  if (!rawHtml) return "";
  const dom = new JSDOM(rawHtml);
  const doc = dom.window.document;
  const images = Array.from(doc.querySelectorAll("img"));

  for (const img of images) {
    const src = img.getAttribute("src");
    if (!src) continue;

    // Check if the image source points to a peanutsquare.com uploads folder (any subdomain)
    if (
      src.startsWith("http") &&
      (src.includes("peanutsquare.com/wp-content/uploads") || src.includes("peanutsquare.com/uploads"))
    ) {
      const alt = img.getAttribute("alt") || "";
      const title = img.getAttribute("title") || "";

      const localUrl = await downloadImageAndRegister(src, alt, title);
      if (localUrl) {
        img.setAttribute("src", localUrl);
        console.log(`[HTML Parser] Rewrote inline image src from ${src} to ${localUrl}`);
      }
    }
  }

  return doc.body.innerHTML;
}

// Core migration orchestrator
async function migrate() {
  console.log("=========================================");
  console.log("  WordPress to Next.js Blog Migration   ");
  console.log("=========================================");

  await loadCache();

  try {
    // Step 1: Fetch initial page to parse pagination headers
    const initUrl = `${WP_SITE_URL}/wp-json/wp/v2/posts?per_page=${POSTS_PER_PAGE}&page=1&_embed=1`;
    console.log(`[API] Fetching page 1 metadata from: ${initUrl}`);
    const initRes = await fetchWithRetry(initUrl);

    const totalPosts = parseInt(initRes.headers.get("X-WP-Total") || "0", 10);
    const totalPages = parseInt(initRes.headers.get("X-WP-TotalPages") || "0", 10);

    console.log(`[API] Total Posts to migrate: ${totalPosts}`);
    console.log(`[API] Total Pages to fetch: ${totalPages}`);

    if (totalPosts === 0) {
      console.log("[Migration] No blog posts found. Exiting.");
      return;
    }

    // Step 2: Loop through pages in reverse or sequential order
    for (let page = 1; page <= totalPages; page++) {
      console.log(`\n-----------------------------------------`);
      console.log(`  Processing Page ${page} of ${totalPages}`);
      console.log(`-----------------------------------------`);

      const pageUrl = `${WP_SITE_URL}/wp-json/wp/v2/posts?per_page=${POSTS_PER_PAGE}&page=${page}&_embed=1`;
      const res = await fetchWithRetry(pageUrl);
      const posts = await res.json() as any[];

      for (const post of posts) {
        const wpId = post.id;
        const slug = post.slug;
        const rawTitle = post.title?.rendered || "";
        const rawExcerpt = post.excerpt?.rendered || "";
        const rawContent = post.content?.rendered || "";
        const status = post.status;
        const dateStr = post.date;

        console.log(`[Post] Migrating post WP ID ${wpId}: "${rawTitle}"`);

        // Check if already processed
        let postExists = false;
        if (cache.posts[wpId]) {
          postExists = true;
        } else {
          const existingPost = await prisma.post.findUnique({
            where: { slug },
            select: { id: true },
          });
          if (existingPost) {
            cache.posts[wpId] = existingPost.id;
            await saveCache();
            postExists = true;
          }
        }

        if (postExists) {
          console.log(`[Post] Post "${rawTitle}" already migrated. Checking for missing images on disk...`);

          // 1. Featured image
          const embeddedMedia = post._embedded?.["wp:featuredmedia"]?.[0];
          if (embeddedMedia && embeddedMedia.source_url) {
            await downloadImageAndRegister(embeddedMedia.source_url, embeddedMedia.alt_text || "", embeddedMedia.title?.rendered || "");
          }

          // 2. Inline images
          await processInlineImagesAndHtml(rawContent);

          console.log(`[Post] Skipped DB upsert for WP ID ${wpId} (already in DB and assets checked)`);
          continue;
        }

        // Decode entities
        const title = decodeHtml(rawTitle);
        const excerpt = decodeHtml(rawExcerpt).replace(/<[^>]*>/g, "").trim(); // Strip html tag wrappers from excerpt

        // Decode and resolve Categories & Tags from embedded WP terms
        const categoryIds: string[] = [];
        const tagLabels: string[] = [];

        const embeddedTerms = post._embedded?.["wp:term"] || [];
        for (const termGroup of embeddedTerms) {
          for (const term of termGroup) {
            if (term.taxonomy === "category") {
              const catWpId = term.id;
              const catName = decodeHtml(term.name);
              const catSlug = term.slug;

              let catCuid = cache.categories[catWpId];
              if (!catCuid) {
                // Upsert category in DB
                const dbCat = await prisma.category.upsert({
                  where: { slug: catSlug },
                  create: { name: catName, slug: catSlug },
                  update: { name: catName },
                });
                catCuid = dbCat.id;
                cache.categories[catWpId] = catCuid;
                await saveCache();
              }
              categoryIds.push(catCuid);
            } else if (term.taxonomy === "post_tag") {
              // Tags are just strings or objects in NextJS post tags resolver
              const tagName = decodeHtml(term.name);
              tagLabels.push(tagName);
            }
          }
        }

        // Fetch & Register Featured Media (from Embedded payload or download directly)
        let featuredImageUrl: string | null = null;
        const embeddedMedia = post._embedded?.["wp:featuredmedia"]?.[0];
        if (embeddedMedia && embeddedMedia.source_url) {
          const mediaUrl = embeddedMedia.source_url;
          const alt = embeddedMedia.alt_text || "";
          const title = embeddedMedia.title?.rendered || "";
          const localUrl = await downloadImageAndRegister(mediaUrl, alt, title);
          if (localUrl) {
            featuredImageUrl = localUrl;
          }
        }

        // Parse HTML Content & Download/Rewrite Inline Image Tags
        const contentHtml = await processInlineImagesAndHtml(rawContent);

        // Map post status
        let dbStatus: PublishStatus = PublishStatus.DRAFT;
        if (status === "publish") {
          dbStatus = PublishStatus.PUBLISHED;
        }

        const publishedAt = dbStatus === PublishStatus.PUBLISHED ? new Date(dateStr) : null;

        // Build robust SEO document JSON structure
        const seoDoc = {
          title,
          description: excerpt,
          ogImage: featuredImageUrl || undefined,
          ogTitle: title,
          ogDescription: excerpt,
          twitterTitle: title,
          twitterDescription: excerpt,
          twitterImage: featuredImageUrl || undefined,
          canonicalUrl: `${WP_SITE_URL}/blog/${slug}`,
          focusKeyword: tagLabels[0] || undefined,
        };

        // Create or update post record
        const dbPost = await prisma.post.upsert({
          where: { slug },
          create: {
            title,
            slug,
            excerpt,
            contentHtml,
            status: dbStatus,
            publishedAt,
            featuredImageUrl,
            seo: seoDoc,
          },
          update: {
            title,
            excerpt,
            contentHtml,
            status: dbStatus,
            publishedAt,
            featuredImageUrl,
            seo: seoDoc,
          },
        });

        // Map PostCategory entries
        await prisma.postCategory.deleteMany({ where: { postId: dbPost.id } });
        if (categoryIds.length > 0) {
          await prisma.postCategory.createMany({
            data: categoryIds.map((categoryId) => ({ postId: dbPost.id, categoryId })),
          });
        }

        // Map PostTag entries
        await prisma.postTag.deleteMany({ where: { postId: dbPost.id } });
        if (tagLabels.length > 0) {
          const tagIds: string[] = [];
          for (const name of tagLabels) {
            const tagSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            const dbTag = await prisma.tag.upsert({
              where: { slug: tagSlug },
              create: { name, slug: tagSlug },
              update: { name },
            });
            tagIds.push(dbTag.id);
          }
          await prisma.postTag.createMany({
            data: tagIds.map((tagId) => ({ postId: dbPost.id, tagId })),
          });
        }

        console.log(`[Post] Successfully upserted post CUID: ${dbPost.id}`);
        cache.posts[wpId] = dbPost.id;
        await saveCache();

        // Small sleep to prevent hammering the server
        await delay(200);
      }
    }

    console.log("\n=========================================");
    console.log("  Migration completed successfully!     ");
    console.log("=========================================");
  } catch (error) {
    console.error("\n[Fatal] Migration failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

migrate();
