import { createHash, randomBytes } from "crypto";

const KEY_PREFIX = "psk_";
const KEY_BYTES = 32;

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

/** Generate a new API key. Returns plaintext (show once) and hash for storage. */
export function generateApiKey(): { plaintext: string; keyHash: string; keyPrefix: string } {
  const secret = randomBytes(KEY_BYTES).toString("base64url");
  const plaintext = `${KEY_PREFIX}${secret}`;
  const keyHash = hashApiKey(plaintext);
  const keyPrefix = plaintext.slice(0, 12);
  return { plaintext, keyHash, keyPrefix };
}

export function looksLikeApiKey(value: string): boolean {
  return value.startsWith(KEY_PREFIX) && value.length > KEY_PREFIX.length + 16;
}
