import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SAS_LOCAL_UPLOADS = "E:\\SAS\\uploads";
const TARGET_ROOT_UPLOADS = path.join(rootDir, "apps", "web", "public", "uploads");
const RAW_KNOWLEDGE_PATH = path.join(
  rootDir,
  "apps",
  "web",
  "modules",
  "themes",
  "peanutsquare",
  "sas",
  "data",
  "raw-knowledge.json"
);

fs.mkdirSync(TARGET_ROOT_UPLOADS, { recursive: true });

const knowledge = JSON.parse(fs.readFileSync(RAW_KNOWLEDGE_PATH, "utf-8"));

let totalFound = 0;
let copiedCount = 0;
let alreadyExisted = 0;
let missingOnDisk = 0;

for (const item of knowledge) {
  const matches = (item.content || "").matchAll(/<img[^>]+src=["']([^"']+)["']/g);
  for (const match of matches) {
    totalFound++;
    const src = match[1];
    // Extract YYYY/MM/filename
    const uploadMatch = src.match(/uploads\/(\d{4}\/\d{2}\/[^"'\s?#]+)/);
    if (!uploadMatch) continue;

    const relPath = uploadMatch[1];
    const sourceFile = path.join(SAS_LOCAL_UPLOADS, relPath.replace(/\//g, path.sep));
    const destFile = path.join(TARGET_ROOT_UPLOADS, relPath.replace(/\//g, path.sep));

    if (fs.existsSync(destFile)) {
      alreadyExisted++;
      continue;
    }

    if (fs.existsSync(sourceFile)) {
      fs.mkdirSync(path.dirname(destFile), { recursive: true });
      fs.copyFileSync(sourceFile, destFile);
      copiedCount++;
    } else {
      missingOnDisk++;
    }
  }
}

console.log("Sync Results:", {
  totalImageTags: totalFound,
  newlyCopied: copiedCount,
  alreadyExisted,
  missingInSourceDump: missingOnDisk,
});
