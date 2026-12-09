import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SAS_LOCAL_UPLOADS = "E:\\SAS\\uploads";
const TARGET_UPLOADS = path.join(rootDir, "apps", "web", "public", "sas", "uploads");

fs.mkdirSync(TARGET_UPLOADS, { recursive: true });

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(destPath, { recursive: true });
      copyRecursive(srcPath, destPath);
    } else {
      if (!fs.existsSync(destPath)) {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
}

console.log("Copying all media assets from E:\\SAS\\uploads to public/sas/uploads...");
copyRecursive(SAS_LOCAL_UPLOADS, TARGET_UPLOADS);
console.log("Asset sync completed!");
