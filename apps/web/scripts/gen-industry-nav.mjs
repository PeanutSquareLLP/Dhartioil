#!/usr/bin/env node
/**
 * Builds the header's Industries / Cities menu from content/industries/*.md and content/cities/*.md.
 * ONLY pages whose front matter "status:" starts with "published" are included, so drafts never
 * appear in the menu. Runs automatically before `next build` (prebuild) and `next dev` (predev).
 * Label = front matter nav_label (falls back to the H1). Link = front matter slug.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "content");
const out = path.join(process.cwd(), "modules/themes/sas/data/industry-nav.generated.json");

function read(collection) {
  const dir = path.join(root, collection);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const src = fs.readFileSync(path.join(dir, f), "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      const fm = src.match(/^\s*(-{3,}|\+{3,}|\*{3,})[^\n]*\n([\s\S]*?)\n\s*\1/)?.[2] ?? src.split(/\n#\s/)[0] ?? "";
      const get = (k) => fm.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1]?.trim() ?? "";
      const h1 = src.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? f;
      const href = get("slug") || `/${collection}/${f.replace(/\.md$/, "")}`;
      return { name: get("nav_label") || h1, href, published: /^published\b/i.test(get("status")) };
    })
    .filter((p) => p.published && /^\/[a-z0-9/-]+$/.test(p.href))
    .map(({ name, href }) => ({ name, href }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const nav = { industries: read("industries"), cities: read("cities") };
const next = `${JSON.stringify(nav, null, 2)}\n`;
if (!fs.existsSync(out) || fs.readFileSync(out, "utf8") !== next) fs.writeFileSync(out, next);
console.log(`[industry-nav] ${nav.industries.length} industries, ${nav.cities.length} cities published`);
