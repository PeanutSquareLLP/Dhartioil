import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SAS_LOCAL_UPLOADS = "E:\\SAS\\uploads";
const TARGET_SAS_ASSETS = path.join(rootDir, "apps", "web", "public", "sas");
const TARGET_DATA_DIR = path.join(
  rootDir,
  "apps",
  "web",
  "modules",
  "themes",
  "peanutsquare",
  "sas",
  "data"
);

// Ensure directories exist
fs.mkdirSync(TARGET_DATA_DIR, { recursive: true });
fs.mkdirSync(TARGET_SAS_ASSETS, { recursive: true });

async function fetchJson(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn(`[WARN] Failed to fetch ${url}:`, err.message);
    return null;
  }
}

function cleanHtml(html) {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\[\/?vc_[^\]]*\]/g, "")
    .replace(/\[\/?elementor[^\]]*\]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8211;/g, "–")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#038;/g, "&")
    .trim();
}

function extractImages(html) {
  const urls = [];
  const imgRegex = /<img[^>]+src="([^">]+)"/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    urls.push(match[1]);
  }
  return urls;
}

async function run() {
  console.log("=== Syncing SAS Content & Assets from sas.peanutsquare.com & E:\\SAS ===");

  // 1. Fetch Pages
  console.log("Fetching WordPress Pages...");
  const pages = (await fetchJson("https://sas.peanutsquare.com/wp-json/wp/v2/pages?per_page=100")) || [];

  // 2. Fetch Knowledge Base
  console.log("Fetching Knowledge Articles...");
  const knowledge = (await fetchJson("https://sas.peanutsquare.com/wp-json/wp/v2/knowledge?per_page=100")) || [];

  // 3. Fetch Posts
  console.log("Fetching Blog Posts...");
  const posts = (await fetchJson("https://sas.peanutsquare.com/wp-json/wp/v2/posts?per_page=100")) || [];

  console.log(`Retrieved ${pages.length} pages, ${knowledge.length} knowledge articles, ${posts.length} posts.`);

  // Write structured data
  const pagesOutput = pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: cleanHtml(p.title?.rendered || ""),
    excerpt: cleanHtml(p.excerpt?.rendered || ""),
    content: cleanHtml(p.content?.rendered || ""),
    images: extractImages(p.content?.rendered || ""),
  }));

  const knowledgeOutput = knowledge.map((k) => ({
    id: k.id,
    slug: k.slug,
    title: cleanHtml(k.title?.rendered || ""),
    excerpt: cleanHtml(k.excerpt?.rendered || ""),
    content: cleanHtml(k.content?.rendered || ""),
    images: extractImages(k.content?.rendered || ""),
  }));

  const postsOutput = posts.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: cleanHtml(post.title?.rendered || ""),
    excerpt: cleanHtml(post.excerpt?.rendered || ""),
    content: cleanHtml(post.content?.rendered || ""),
    images: extractImages(post.content?.rendered || ""),
  }));

  fs.writeFileSync(
    path.join(TARGET_DATA_DIR, "raw-pages.json"),
    JSON.stringify(pagesOutput, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(TARGET_DATA_DIR, "raw-knowledge.json"),
    JSON.stringify(knowledgeOutput, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(TARGET_DATA_DIR, "raw-posts.json"),
    JSON.stringify(postsOutput, null, 2),
    "utf-8"
  );

  console.log("Raw content successfully written to:", TARGET_DATA_DIR);
}

run().catch((e) => {
  console.error("Error syncing SAS content:", e);
});
