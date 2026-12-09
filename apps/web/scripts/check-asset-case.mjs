import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const themeRoot = path.join(repoRoot, "apps/web/public/themes/peanutsquare");
const scanRoots = [
  path.join(repoRoot, "apps/web"),
  path.join(repoRoot, "reference/templates"),
];

const filesOnDisk = new Map();
function walk(dir, rel = "") {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, nextRel);
    else filesOnDisk.set(nextRel.toLowerCase(), nextRel.replace(/\\/g, "/"));
  }
}
walk(themeRoot);

const refPattern =
  /(?:assets\/images\/[A-Za-z0-9._\-/]+|\/themes\/peanutsquare\/images\/[A-Za-z0-9._\-/]+)(?:\?[A-Za-z0-9=&._\-]+)?/g;

function normalizeRef(raw) {
  const trimmed = raw.trim().split("?")[0];
  if (trimmed.startsWith("/themes/peanutsquare/")) {
    return trimmed.replace(/^\/themes\/peanutsquare\//, "assets/");
  }
  return trimmed;
}

function scanFile(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  const refs = text.match(refPattern) ?? [];
  const hits = [];
  for (const raw of refs) {
    const ref = normalizeRef(raw);
    const rel = ref.replace(/^assets\//, "");
    const key = rel.toLowerCase();
    if (!filesOnDisk.has(key)) {
      if (ref.includes("foo.jpg") || ref.endsWith("/")) continue;
      hits.push({ file: filePath, ref, issue: "missing" });
    } else if (filesOnDisk.get(key) !== rel) {
      hits.push({
        file: filePath,
        ref,
        actual: `assets/${filesOnDisk.get(key)}`,
        issue: "case-mismatch",
      });
    }
  }
  return hits;
}

function walkSources(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "public") continue;
      walkSources(full, out);
    } else if (/\.(tsx?|jsx?|html|json)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const allHits = [];
for (const root of scanRoots) {
  for (const file of walkSources(root)) {
    allHits.push(...scanFile(file));
  }
}

const unique = new Map();
for (const hit of allHits) {
  const key = `${hit.issue}:${hit.ref}:${hit.actual ?? ""}`;
  if (!unique.has(key)) unique.set(key, hit);
}

const results = [...unique.values()]
  .filter((hit) => hit.issue === "case-mismatch")
  .sort((a, b) => a.ref.localeCompare(b.ref));
console.log(JSON.stringify(results, null, 2));
console.error(`Checked theme assets; found ${results.length} case mismatch(es).`);
