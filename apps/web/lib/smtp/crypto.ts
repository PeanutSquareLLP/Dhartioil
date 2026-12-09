import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const V2_PREFIX = "v2:";
const LEGACY_SALT = "ps-smtp-settings";

function resolveEncryptionKeyMaterial(): string | null {
  const explicit = process.env.SETTINGS_ENCRYPTION_KEY?.trim();
  if (explicit) return explicit;

  if (process.env.NODE_ENV === "development") {
    const fallback =
      process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim();
    if (fallback) return fallback;
  }

  return null;
}

function deriveKey(raw: string, salt: Buffer | string): Buffer {
  try {
    const decoded = Buffer.from(raw, "base64");
    if (decoded.length === 32) return decoded;
  } catch {
    /* fall through — treat as passphrase */
  }
  return scryptSync(raw, salt, 32);
}

function requireKeyMaterial(): string {
  const raw = resolveEncryptionKeyMaterial();
  if (!raw) {
    throw new Error("SETTINGS_ENCRYPTION_KEY is not set");
  }
  return raw;
}

/**
 * Encrypts a plaintext SMTP password for storage. Output is base64(iv:salt:tag:ciphertext).
 */
export function encryptSmtpPassword(plaintext: string): string {
  const raw = requireKeyMaterial();
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, deriveKey(raw, salt), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([salt, iv, tag, encrypted]);
  return `${V2_PREFIX}${payload.toString("base64")}`;
}

/**
 * Decrypts a password previously encrypted with encryptSmtpPassword.
 */
export function decryptSmtpPassword(encryptedBase64: string): string {
  const raw = requireKeyMaterial();
  if (encryptedBase64.startsWith(V2_PREFIX)) {
    const payload = Buffer.from(encryptedBase64.slice(V2_PREFIX.length), "base64");
    const salt = payload.subarray(0, SALT_LENGTH);
    const iv = payload.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const tag = payload.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = payload.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
    const decipher = createDecipheriv(ALGORITHM, deriveKey(raw, salt), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  }

  const payload = Buffer.from(encryptedBase64, "base64");
  const iv = payload.subarray(0, IV_LENGTH);
  const tag = payload.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = payload.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, deriveKey(raw, LEGACY_SALT), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function hasEncryptionKey(): boolean {
  return Boolean(resolveEncryptionKeyMaterial());
}

/** True when using AUTH_SECRET fallback instead of SETTINGS_ENCRYPTION_KEY. */
export function isUsingDevEncryptionFallback(): boolean {
  if (process.env.SETTINGS_ENCRYPTION_KEY?.trim()) return false;
  return process.env.NODE_ENV === "development" && hasEncryptionKey();
}
