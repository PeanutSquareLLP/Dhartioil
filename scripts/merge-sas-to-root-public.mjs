import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SAS_PUBLIC = path.join(rootDir, "apps", "web", "public", "sas");
const ROOT_PUBLIC = path.join(rootDir, "apps", "web", "public");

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

// 1. Copy uploads from public/sas/uploads into public/uploads
console.log("Merging public/sas/uploads into public/uploads...");
copyRecursive(path.join(SAS_PUBLIC, "uploads"), path.join(ROOT_PUBLIC, "uploads"));

// 2. Copy icons, capabilities, knowledge-icons, exact-12 into public/
const dirsToMerge = ["icons", "capabilities", "knowledge-icons", "exact-12", "integrations"];
for (const dir of dirsToMerge) {
  const src = path.join(SAS_PUBLIC, dir);
  const dest = path.join(ROOT_PUBLIC, dir);
  if (fs.existsSync(src)) {
    console.log(`Merging ${dir}...`);
    fs.mkdirSync(dest, { recursive: true });
    copyRecursive(src, dest);
  }
}

// 3. Also ensure uploads from public/uploads are mirrored to public/sas/uploads so legacy /sas/uploads paths ALSO work
console.log("Mirroring public/uploads into public/sas/uploads for dual-path compatibility...");
copyRecursive(path.join(ROOT_PUBLIC, "uploads"), path.join(SAS_PUBLIC, "uploads"));

console.log("Asset merge complete!");
