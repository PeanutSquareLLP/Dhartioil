import { mkdir, readFile, stat, writeFile } from "fs/promises";
import { randomBytes } from "crypto";
import path from "path";
import { getWebPublicDir, normalizeSafeRaster } from "@/lib/media-upload-path";

/** Social calendar uploads: JPEG, PNG and MP4 only. */
export const SOCIAL_MEDIA_MIME = ["image/jpeg", "image/png", "video/mp4"] as const;
export const SOCIAL_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const SOCIAL_VIDEO_MAX_BYTES = 100 * 1024 * 1024;
export const SOCIAL_MAX_FILES = 10;
export const GBP_MIN_WIDTH = 400;
export const GBP_MIN_HEIGHT = 300;

export type CheckedMedia =
  | { kind: "image"; ext: ".jpg" | ".png"; mime: "image/jpeg" | "image/png"; bytes: Buffer; width: number | null; height: number | null }
  | { kind: "video"; ext: ".mp4"; mime: "video/mp4"; bytes: Buffer; width: null; height: null };

/** Width/height from a PNG IHDR or a JPEG SOF segment. */
export function imageSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length >= 24 && buf[0] === 0x89 && buf.subarray(12, 16).toString("ascii") === "IHDR") {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let o = 2;
    while (o + 9 < buf.length) {
      if (buf[o] !== 0xff) return null;
      const marker = buf[o + 1] ?? 0;
      if (marker === 0xff) {
        o += 1;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        o += 2;
        continue;
      }
      const len = buf.readUInt16BE(o + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { height: buf.readUInt16BE(o + 5), width: buf.readUInt16BE(o + 7) };
      if (marker === 0xda || marker === 0xd9) return null;
      o += 2 + len;
    }
  }
  return null;
}

/** MP4: an ISO-BMFF `ftyp` box whose brand is not QuickTime. */
function isMp4(buf: Buffer): boolean {
  if (buf.length < 12 || buf.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const brand = buf.subarray(8, 12).toString("latin1");
  return brand !== "qt  ";
}

/** Checks declared MIME, size and real content. Throws a user-facing Error when not allowed. */
export function checkSocialMedia(buf: Buffer, declaredMime: string): CheckedMedia {
  const mime = declaredMime.toLowerCase();
  if (!(SOCIAL_MEDIA_MIME as readonly string[]).includes(mime)) throw new Error("Only JPEG, PNG and MP4 files are accepted.");
  if (mime === "video/mp4") {
    if (buf.length > SOCIAL_VIDEO_MAX_BYTES) throw new Error("Videos must be 100 MB or smaller.");
    if (!isMp4(buf)) throw new Error("That file is not a real MP4 video.");
    return { kind: "video", ext: ".mp4", mime: "video/mp4", bytes: buf, width: null, height: null };
  }
  if (buf.length > SOCIAL_IMAGE_MAX_BYTES) throw new Error("Images must be 10 MB or smaller.");
  const safe = normalizeSafeRaster(buf);
  const want = mime === "image/png" ? ".png" : ".jpg";
  if (!safe || safe.ext !== want) throw new Error("That file is not a real JPEG or PNG image.");
  const size = imageSize(safe.bytes);
  return { kind: "image", ext: want, mime: mime as "image/jpeg" | "image/png", bytes: safe.bytes, width: size?.width ?? null, height: size?.height ?? null };
}

/**
 * For an image hosted in this site's /uploads, returns its pixel size; null for other hosts
 * or unreadable files (those can't be checked here).
 */
export async function localUploadImageSize(url: string, origin: string): Promise<{ width: number; height: number } | null> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.origin !== new URL(origin).origin || !u.pathname.startsWith("/uploads/")) return null;
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
  const pub = getWebPublicDir();
  const disk = path.resolve(pub, rel);
  if (!disk.startsWith(path.join(pub, "uploads") + path.sep)) return null;
  try {
    const st = await stat(disk);
    if (!st.isFile() || st.size > SOCIAL_IMAGE_MAX_BYTES * 2) return null;
    return imageSize(await readFile(disk));
  } catch {
    return null;
  }
}

/**
 * Writes the file to public/uploads/YYYY/MM/DD/social-<random>.<ext> (the media library's storage)
 * and returns its site-relative URL. The name never comes from the uploader.
 */
export async function saveSocialUpload(bytes: Buffer, ext: ".jpg" | ".png" | ".mp4", now = new Date()): Promise<string> {
  const y = String(now.getUTCFullYear());
  const mo = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const dir = path.join(getWebPublicDir(), "uploads", y, mo, d);
  await mkdir(dir, { recursive: true });
  const name = `social-${randomBytes(12).toString("hex")}${ext}`;
  await writeFile(path.join(dir, name), bytes, { flag: "wx" });
  return `/uploads/${y}/${mo}/${d}/${name}`;
}
