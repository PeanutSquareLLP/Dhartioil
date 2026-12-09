import { cookies } from "next/headers";
import { API_KEY_REVEAL_COOKIE } from "./api-key-constants";
import { peekApiKeyRevealByKeyId, peekApiKeyRevealByToken } from "./api-key-reveal-store";

/** Resolve one-time plaintext for the key detail page (token query, then store by id, then cookie). */
export async function resolveApiKeyReveal(opts: {
  keyId: string;
  revealToken?: string | null;
}): Promise<string | null> {
  if (opts.revealToken) {
    const fromToken = peekApiKeyRevealByToken(opts.revealToken);
    if (fromToken) return fromToken;
  }

  const fromStore = peekApiKeyRevealByKeyId(opts.keyId);
  if (fromStore) return fromStore;

  const jar = await cookies();
  const raw = jar.get(API_KEY_REVEAL_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { id?: string; plaintext?: string };
    if (parsed.id === opts.keyId && typeof parsed.plaintext === "string") {
      return parsed.plaintext;
    }
  } catch {
    /* ignore */
  }
  return null;
}
