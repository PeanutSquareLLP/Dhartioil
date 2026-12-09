/**
 * Capture OG viewport screenshots (1200x630) via Chrome CLI headless.
 * Usage (from apps/web, with web server running):
 *   bun scripts/capture-og-screenshots.mjs
 *   BASE_URL=http://localhost:3000 bun scripts/capture-og-screenshots.mjs
 */
import { spawnSync, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const ogDir = path.join(webRoot, "public", "themes", "peanutsquare", "images", "og");
const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const chrome =
  process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const apps = JSON.parse(
  fs.readFileSync(path.join(webRoot, "modules/themes/sas/data/raw-apps.json"), "utf8"),
).map((a) => a.slug);

const industries = JSON.parse(
  fs.readFileSync(
    path.join(webRoot, "modules/themes/sas/data/raw-industries.json"),
    "utf8",
  ),
).map((i) => i.slug);

/** @type {{ slug: string; path: string }[]} */
const pages = [
  { slug: "sas", path: "/" },
  { slug: "pricing", path: "/pricing" },
  { slug: "about", path: "/about" },
  { slug: "contact", path: "/contact" },
  { slug: "careers", path: "/careers" },
  { slug: "viasocket", path: "/integrations/viasocket" },
  { slug: "clients", path: "/clients" },
  { slug: "case-studies", path: "/case-studies" },
  { slug: "blog", path: "/blog" },
  { slug: "knowledge", path: "/knowledge" },
  { slug: "privacy-policy", path: "/privacy-policy" },
  { slug: "terms-and-conditions", path: "/terms-and-conditions" },
  { slug: "cancellation-and-refund-policy", path: "/cancellation-and-refund-policy" },
  ...industries.map((slug) => ({ slug, path: `/industries/${slug}` })),
  ...apps.map((slug) => ({ slug, path: `/apps/${slug}` })),
];

/** Optional: ONLY=privacy-policy,terms-and-conditions bun scripts/capture-og-screenshots.mjs */
const onlySlugs = (process.env.ONLY || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const pagesToCapture = onlySlugs.length
  ? pages.filter((p) => onlySlugs.includes(p.slug))
  : pages;

fs.mkdirSync(ogDir, { recursive: true });

function pngToJpg(pngPath, jpgPath) {
  const ps = `
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('${pngPath.replace(/'/g, "''")}')
$img.Save('${jpgPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Jpeg)
$img.Dispose()
`;
  try {
    execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], {
      stdio: "pipe",
      timeout: 30_000,
    });
    return fs.existsSync(jpgPath);
  } catch {
    return false;
  }
}

function capture(url, outPng) {
  const userDataDir = path.join(ogDir, ".chrome-profile");
  fs.mkdirSync(userDataDir, { recursive: true });
  const result = spawnSync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--window-size=1200,630",
      `--user-data-dir=${userDataDir}`,
      `--screenshot=${outPng}`,
      "--virtual-time-budget=8000",
      url,
    ],
    { encoding: "utf8", timeout: 120_000 },
  );
  if (result.error) throw result.error;
  if (!fs.existsSync(outPng)) {
    throw new Error(result.stderr || result.stdout || `Chrome exit ${result.status}`);
  }
}

async function waitForServer(url, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Server not reachable at ${url}`);
}

async function main() {
  if (!fs.existsSync(chrome)) {
    throw new Error(`Chrome not found at ${chrome}`);
  }
  console.log(`Waiting for ${baseUrl} ...`);
  await waitForServer(baseUrl);
  console.log(`Capturing ${pagesToCapture.length} OG screenshots → ${ogDir}`);

  let ok = 0;
  let fail = 0;

  for (const entry of pagesToCapture) {
    const url = `${baseUrl}${entry.path}`;
    const tmpPng = path.join(ogDir, `${entry.slug}.tmp.png`);
    const outJpg = path.join(ogDir, `${entry.slug}.jpg`);
    try {
      capture(url, tmpPng);
      if (!pngToJpg(tmpPng, outJpg)) {
        throw new Error("PNG→JPEG conversion failed");
      }
      try {
        fs.unlinkSync(tmpPng);
      } catch {
        // ignore
      }
      ok += 1;
      console.log(`✓ ${entry.slug} ← ${entry.path}`);
    } catch (err) {
      fail += 1;
      try {
        if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
      } catch {
        // ignore
      }
      console.error(`✗ ${entry.slug} ← ${entry.path}:`, err instanceof Error ? err.message : err);
    }
  }

  // Keep home.jpg in sync with sas homepage thumbnail for layout fallback
  try {
    fs.copyFileSync(path.join(ogDir, "sas.jpg"), path.join(ogDir, "home.jpg"));
  } catch {
    // ignore
  }

  try {
    fs.rmSync(path.join(ogDir, ".chrome-profile"), { recursive: true, force: true });
  } catch {
    // ignore
  }

  console.log(`Done. ok=${ok} fail=${fail}`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
