/**
 * IndexNow: tells Bing (which ChatGPT search uses), Yandex, Seznam and Naver that URLs changed,
 * so new or edited pages are recrawled in hours instead of weeks.
 *
 * Setup: set INDEXNOW_KEY (8–128 chars, a–z, A–Z, 0–9, dashes) in the deployment env. The key is
 * served at /indexnow-key.txt, which is the keyLocation sent with every submission.
 * Docs: https://www.indexnow.org/documentation
 */
const KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;
const ENDPOINT = "https://api.indexnow.org/indexnow";
/** IndexNow accepts up to 10,000 URLs per request. */
const MAX_URLS_PER_REQUEST = 10_000;

export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";

export function getIndexNowKey(): string | null {
  const key = process.env.INDEXNOW_KEY?.trim();
  return key && KEY_PATTERN.test(key) ? key : null;
}

export interface IndexNowResult {
  readonly ok: boolean;
  readonly status: number;
  readonly submitted: number;
  readonly message: string;
}

/** Keeps only absolute http(s) URLs on the site's own host, without duplicates. */
export function filterSiteUrls(urls: readonly string[], siteBaseUrl: string): string[] {
  const host = new URL(siteBaseUrl).host;
  const seen = new Set<string>();
  for (const raw of urls) {
    try {
      const u = new URL(raw);
      if ((u.protocol === "https:" || u.protocol === "http:") && u.host === host) seen.add(u.toString());
    } catch {
      // Not a URL: skip it.
    }
  }
  return [...seen];
}

/** Submits URLs on the site's own host to IndexNow in batches. */
export async function submitToIndexNow(
  urls: readonly string[],
  siteBaseUrl: string,
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<IndexNowResult> {
  if (!KEY_PATTERN.test(key)) {
    return { ok: false, status: 0, submitted: 0, message: "INDEXNOW_KEY is missing or not 8–128 letters, digits or dashes." };
  }
  const urlList = filterSiteUrls(urls, siteBaseUrl);
  if (urlList.length === 0) return { ok: false, status: 0, submitted: 0, message: "No URLs on this site's host to submit." };

  const base = new URL(siteBaseUrl);
  let submitted = 0;
  for (let i = 0; i < urlList.length; i += MAX_URLS_PER_REQUEST) {
    const batch = urlList.slice(i, i + MAX_URLS_PER_REQUEST);
    const res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: base.host,
        key,
        keyLocation: `${base.origin}${INDEXNOW_KEY_PATH}`,
        urlList: batch,
      }),
    });
    // 200 = accepted, 202 = accepted, key validation pending.
    if (res.status !== 200 && res.status !== 202) {
      const body = await res.text().catch(() => "");
      return { ok: false, status: res.status, submitted, message: `IndexNow rejected the batch: ${res.status} ${body.slice(0, 200)}` };
    }
    submitted += batch.length;
  }
  return { ok: true, status: 200, submitted, message: `Submitted ${submitted} URL(s) to IndexNow.` };
}
