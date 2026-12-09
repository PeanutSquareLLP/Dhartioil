import { getIndexNowKey } from "@/lib/seo/indexnow";

/** IndexNow key file (keyLocation). 404 until INDEXNOW_KEY is set. */
export function GET(): Response {
  const key = getIndexNowKey();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
