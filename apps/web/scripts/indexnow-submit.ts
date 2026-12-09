/**
 * Pings IndexNow (Bing, Yandex, ...) with every URL in the live sitemap, or with the URLs given.
 * Run after a deploy that adds or changes pages, from apps/web:
 *
 *   bun run seo:indexnow                     (reads INDEXNOW_KEY from the repo-root .env)
 *   bun run seo:indexnow https://sas.peanutsquare.com/guides/indiamart-crm
 *
 * The first run on a new key can return 403 "SiteVerificationNotCompleted" while IndexNow
 * fetches /indexnow-key.txt; run it again after a minute.
 *
 * The deployed site must serve the same key at /indexnow-key.txt first.
 */
import { getIndexNowKey, INDEXNOW_KEY_PATH, submitToIndexNow } from "../lib/seo/indexnow";

async function sitemapUrls(base: string): Promise<string[]> {
  const res = await fetch(`${base}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap.xml returned ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => (m[1] ?? "").trim()).filter(Boolean);
}

async function main(): Promise<void> {
  const base = (process.env.SITE_URL || "https://sas.peanutsquare.com").replace(/\/+$/, "");
  const key = getIndexNowKey();
  if (!key) throw new Error("Set INDEXNOW_KEY (8–128 letters, digits or dashes).");

  const live = await fetch(`${base}${INDEXNOW_KEY_PATH}`);
  if (!live.ok || (await live.text()).trim() !== key) {
    throw new Error(`${base}${INDEXNOW_KEY_PATH} does not serve this key yet. Deploy with INDEXNOW_KEY set first.`);
  }

  const args = process.argv.slice(2);
  const urls = args.length > 0 ? args : await sitemapUrls(base);
  const result = await submitToIndexNow(urls, base, key);
  console.log(`[indexnow] ${result.message}`);
  if (!result.ok) process.exit(1);
}

main().catch((err: unknown) => {
  console.error(`[indexnow] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
