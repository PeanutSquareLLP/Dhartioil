import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const AUTH_TAG_LEN = 16;
const KDF_SALT = "ps-smm-settings-v1";

function deriveKey(rawSecret: string): Buffer {
  return scryptSync(rawSecret, KDF_SALT, 32);
}

/** 32-byte test key when NODE_ENV=test and no env set */
function testKey(): Buffer {
  return scryptSync("ps-smm-test-secret______________", KDF_SALT, 32);
}

export function smmEncryptionKey(): Buffer | null {
  const raw = process.env.SMM_ENCRYPTION_KEY?.trim();
  if (raw) return deriveKey(raw);
  if (process.env.NODE_ENV === "test") return testKey();
  return null;
}

/** Returns base64(iv + tag + ciphertext), or null if encryption unavailable. */
export function encryptSetting(plain: string): string | null {
  const key = smmEncryptionKey();
  if (!key) return null;
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptSetting(blob: string): string | null {
  const key = smmEncryptionKey();
  if (!key) return null;
  const buf = Buffer.from(blob, "base64");
  if (buf.length < IV_LEN + AUTH_TAG_LEN + 1) return null;
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN);
  const data = buf.subarray(IV_LEN + AUTH_TAG_LEN);
  try {
    const decipher = createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
