type RevealEntry = { plaintext: string; expiresAt: number };

const store = new Map<string, RevealEntry>();

const TTL_MS = 2 * 60 * 1000;

function prune() {
  const now = Date.now();
  for (const [k, v] of store) {
    if (v.expiresAt <= now) store.delete(k);
  }
}

/** Store plaintext for one-time reveal after create. Returns a token for the redirect URL. */
export function putApiKeyReveal(keyId: string, plaintext: string): string {
  prune();
  const token = crypto.randomUUID();
  const entry: RevealEntry = { plaintext, expiresAt: Date.now() + TTL_MS };
  store.set(token, entry);
  store.set(`id:${keyId}`, entry);
  return token;
}

export function peekApiKeyRevealByToken(token: string): string | null {
  prune();
  return store.get(token)?.plaintext ?? null;
}

export function peekApiKeyRevealByKeyId(keyId: string): string | null {
  prune();
  return store.get(`id:${keyId}`)?.plaintext ?? null;
}

export function clearApiKeyReveal(keyId: string, token?: string | null): void {
  store.delete(`id:${keyId}`);
  if (token) store.delete(token);
}
