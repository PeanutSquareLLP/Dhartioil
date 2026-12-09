import { prisma } from "@repo/db";
import fs from "fs/promises";
import path from "path";
import { JSDOM } from "jsdom";

const WP_SITE_URL = "https://www.peanutsquare.com";
const CACHE_FILE_PATH = path.join(process.cwd(), "scratch", "migration_cache.json");

// Helper to normalize string for comparison
function normalizeName(filename: string): string {
  return decodeURIComponent(filename)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Find matching remote URL from cache
function findRemoteUrl(localUrl: string, cacheMedia: Record<string, string>): string | null {
  const localBasename = path.basename(localUrl);
  const normLocal = normalizeName(localBasename);

  // Try to find match in cache by comparing normalized basenames
  for (const remoteUrl of Object.keys(cacheMedia)) {
    const remoteBasename = path.basename(remoteUrl);
    const normRemote = normalizeName(remoteBasename);

    if (normLocal === normRemote || 
        (normLocal.length >= 15 && normRemote.length >= 15 && normLocal.substring(0, 15) === normRemote.substring(0, 15))) {
      return remoteUrl;
    }
  }
  return null;
}

async function downloadFile(url: string, destPath: string): Promise<boolean> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.writeFile(destPath, buffer);
    console.log(`[Success] Downloaded ${url} -> ${destPath}`);
    return true;
  } catch (error: any) {
    console.error(`[Error] Failed to download ${url}:`, error.message);
    return false;
  }
}

async function main() {
  console.log("=========================================");
  console.log("   Blog Media Assets Recovery Script     ");
  console.log("=========================================");

  // 1. Load Migration Cache
  let cacheMedia: Record<string, string> = {};
  try {
    const data = await fs.readFile(CACHE_FILE_PATH, "utf-8");
    const parsed = JSON.parse(data);
    cacheMedia = parsed.media || {};
    console.log(`[Cache] Loaded ${Object.keys(cacheMedia).length} media mappings from cache.`);
  } catch (err) {
    console.warn(`[Cache] Warning: Could not load cache from ${CACHE_FILE_PATH}.`);
  }

  // 2. Collect all local image URLs from the Database
  const localUrls = new Set<string>();

  // A. Featured images from Post table
  const posts = await prisma.post.findMany({
    select: { featuredImageUrl: true, contentHtml: true }
  });

  posts.forEach(post => {
    if (post.featuredImageUrl && post.featuredImageUrl.startsWith("/uploads/")) {
      localUrls.add(post.featuredImageUrl);
    }
    
    // Parse inline images from contentHtml
    const regex = /<img[^>]+src="([^">]+)"/g;
    let match;
    while ((match = regex.exec(post.contentHtml || '')) !== null) {
      const src = match[1];
      if (src && src.startsWith("/uploads/")) {
        localUrls.add(src);
      }
    }
  });

  // B. URLs from MediaAsset table
  const assets = await prisma.mediaAsset.findMany({
    select: { url: true }
  });
  assets.forEach(asset => {
    if (asset.url && asset.url.startsWith("/uploads/")) {
      localUrls.add(asset.url);
    }
  });

  console.log(`[DB Scan] Found ${localUrls.size} unique local image URLs referenced in DB.`);

  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  // Let's first search in WP by slug-matching (smart recovery)
  let page = 1;
  let hasMore = true;
  const processedLocalUrls = new Set<string>();

  while (hasMore) {
    console.log(`Fetching page ${page} from WordPress...`);
    const wpUrl = `${WP_SITE_URL}/wp-json/wp/v2/posts?per_page=50&page=${page}&_embed=1`;
    let response;
    try {
      response = await fetch(wpUrl);
    } catch (e) {
      console.error("Fetch failed", e);
      break;
    }

    if (!response.ok) {
      break;
    }

    const totalPages = parseInt(response.headers.get("X-WP-TotalPages") || "1", 10);
    const wpPosts = (await response.json()) as any[];

    if (!wpPosts || wpPosts.length === 0) {
      break;
    }

    for (const wpPost of wpPosts) {
      const slug = wpPost.slug;
      
      const dbPost = await prisma.post.findUnique({
        where: { slug },
        select: { id: true, title: true, featuredImageUrl: true, contentHtml: true }
      });

      if (!dbPost) continue;

      // Recover Featured Image
      if (dbPost.featuredImageUrl && dbPost.featuredImageUrl.startsWith("/uploads/")) {
        const localUrl = dbPost.featuredImageUrl;
        processedLocalUrls.add(localUrl);
        const localPath = path.join(process.cwd(), "apps", "web", "public", localUrl);
        try {
          await fs.access(localPath);
          skippedCount++;
        } catch {
          const embeddedMedia = wpPost._embedded?.["wp:featuredmedia"]?.[0];
          if (embeddedMedia && embeddedMedia.source_url) {
            console.log(`[Featured] Recovering: ${localUrl}`);
            const ok = await downloadFile(embeddedMedia.source_url, localPath);
            if (ok) successCount++;
            else failedCount++;
          }
        }
      }

      // Recover Inline Images
      const localImgUrls: string[] = [];
      const regex = /<img[^>]+src="([^">]+)"/g;
      let match;
      while ((match = regex.exec(dbPost.contentHtml || '')) !== null) {
        const src = match[1];
        if (src && src.startsWith("/uploads/")) {
          localImgUrls.push(src);
        }
      }

      if (localImgUrls.length > 0) {
        const dom = new JSDOM(wpPost.content?.rendered || "");
        const doc = dom.window.document;
        const remoteImgElements = Array.from(doc.querySelectorAll("img"));
        const remoteImgUrls = remoteImgElements
          .map(img => img.getAttribute("src"))
          .filter((src): src is string => !!src && src.startsWith("http"));

        for (let i = 0; i < localImgUrls.length; i++) {
          const localUrl = localImgUrls[i];
          const remoteUrl = remoteImgUrls[i];

          if (localUrl && remoteUrl) {
            processedLocalUrls.add(localUrl);
            const localPath = path.join(process.cwd(), "apps", "web", "public", localUrl);
            try {
              await fs.access(localPath);
              skippedCount++;
            } catch {
              console.log(`[Inline] Recovering: ${localUrl} from ${remoteUrl}`);
              const ok = await downloadFile(remoteUrl, localPath);
              if (ok) successCount++;
              else failedCount++;
            }
          }
        }
      }
    }

    if (page >= totalPages) {
      hasMore = false;
    } else {
      page++;
    }
  }

  // Any remaining URLs that weren't matched via WordPress posts page-by-page mapping
  // can fallback to the cache normalization mapping
  for (const localUrl of localUrls) {
    if (processedLocalUrls.has(localUrl)) continue;

    const diskPath = path.join(process.cwd(), "apps", "web", "public", localUrl);
    try {
      await fs.access(diskPath);
      skippedCount++;
      continue;
    } catch {
      // missing
    }

    const remoteUrl = findRemoteUrl(localUrl, cacheMedia);
    if (remoteUrl) {
      console.log(`[Fallback] Recovering remaining: ${localUrl} via cache`);
      const ok = await downloadFile(remoteUrl, diskPath);
      if (ok) successCount++;
      else failedCount++;
    } else {
      console.warn(`[Warning] Could not find remote source for remaining URL: ${localUrl}`);
      failedCount++;
    }
  }

  console.log(`\n=========================================`);
  console.log("            Recovery Summary             ");
  console.log("=========================================");
  console.log(`Skipped (already on disk): ${skippedCount}`);
  console.log(`Successfully recovered:    ${successCount}`);
  console.log(`Failed to recover:         ${failedCount}`);
  console.log("=========================================");
}

main()
  .catch(e => {
    console.error("Global recovery script failure:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
