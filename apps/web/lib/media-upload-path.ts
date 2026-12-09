import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { access } from "fs/promises";

import { sanitizeUploadedSvg, SVG_TOO_LARGE_ERROR, SVG_UPLOAD_ERROR } from "@/lib/svg-upload-sanitize";

export const IMAGE_UPLOAD_ERROR = "Only JPG, JPEG, PNG, WEBP, GIF, and SVG are accepted.";

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"]);
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const CLIENT_UPLOAD_ERRORS = new Set([IMAGE_UPLOAD_ERROR, SVG_UPLOAD_ERROR, SVG_TOO_LARGE_ERROR]);

export function clientUploadError(error: unknown): string | null {
  if (error instanceof Error && CLIENT_UPLOAD_ERRORS.has(error.message)) return error.message;
  return null;
}

export function getWebPublicDir(): string {
  const cwd = process.cwd();
  if (path.basename(cwd) === "web") {
    return path.join(cwd, "public");
  }
  return path.join(cwd, "apps", "web", "public");
}

export function slugifyBaseName(originalName: string): { base: string; ext: string } {
  const m = originalName.match(/(\.[^./\\]+)$/);
  const extMatch = m?.[1] ?? "";
  const extRaw = extMatch.toLowerCase();
  const ext = extRaw === ".jpeg" ? ".jpg" : extRaw;
  const basePart = (extMatch ? originalName.slice(0, -extMatch.length) : originalName).trim() || "file";
  const base = basePart
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const safeBase = base || "file";
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error(IMAGE_UPLOAD_ERROR);
  }
  return { base: safeBase, ext };
}

export function validateMime(mime: string): boolean {
  return ALLOWED_MIME.has(mime);
}

function sniffRasterExt(buf: Buffer): ".jpg" | ".png" | ".gif" | ".webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return ".png";
  }
  if (buf.length >= 6) {
    const sig = buf.subarray(0, 6).toString("ascii");
    if (sig === "GIF87a" || sig === "GIF89a") return ".gif";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

const MARKUP_NEEDLES = ["<svg", "<script", "<?xml", "<!doctype", "<html", "javascript:"];

type RasterExt = ".jpg" | ".png" | ".gif" | ".webp";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Text and provenance chunks. ChatGPT stores an SVG thumbnail inside caBX. */
const PNG_METADATA_CHUNKS = new Set(["caBX", "tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
const PNG_PIXEL_CHUNKS = new Set(["IDAT", "fdAT"]);
const WEBP_PIXEL_CHUNKS = new Set(["VP8 ", "VP8L", "VP8X", "ANIM", "ANMF", "ALPH"]);

function containsActiveMarkup(buf: Buffer): boolean {
  const sample = buf.toString("latin1").toLowerCase();
  return MARKUP_NEEDLES.some((needle) => sample.includes(needle));
}

function stripPngMetadata(buf: Buffer): Buffer | null {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const parts: Buffer[] = [buf.subarray(0, 8)];
  let offset = 8;
  let sawHeader = false;
  let sawPixels = false;
  let sawEnd = false;

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    if (!/^[A-Za-z]{4}$/.test(type)) return null;
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > buf.length) return null;
    const payload = buf.subarray(offset + 8, offset + 8 + length);
    const first = type.charAt(0);
    const ancillary = first === first.toLowerCase();
    const drop =
      PNG_METADATA_CHUNKS.has(type) ||
      (ancillary && !PNG_PIXEL_CHUNKS.has(type) && containsActiveMarkup(payload));
    if (!drop) parts.push(buf.subarray(offset, chunkEnd));
    if (type === "IHDR") sawHeader = true;
    if (type === "IDAT") sawPixels = true;
    offset = chunkEnd;
    if (type === "IEND") {
      sawEnd = true;
      break;
    }
  }

  if (!sawHeader || !sawPixels || !sawEnd) return null;
  return Buffer.concat(parts);
}

function pngHasMarkupOutsidePixels(buf: Buffer): boolean {
  let offset = 8;
  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > buf.length) return true;
    if (!PNG_PIXEL_CHUNKS.has(type) && containsActiveMarkup(buf.subarray(offset + 8, offset + 8 + length))) {
      return true;
    }
    offset = chunkEnd;
    if (type === "IEND") return false;
  }
  return false;
}

function stripJpegMetadata(buf: Buffer): Buffer | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const parts: Buffer[] = [buf.subarray(0, 2)];
  let offset = 2;

  while (offset < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const markerStart = offset;
    offset += 1;
    while (offset < buf.length && buf[offset] === 0xff) offset += 1;
    if (offset >= buf.length) return null;
    const marker = buf[offset] ?? 0;
    offset += 1;
    if (marker === 0xd9) {
      parts.push(buf.subarray(markerStart, offset));
      break;
    }
    if (marker === 0xda) {
      parts.push(buf.subarray(markerStart));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(buf.subarray(markerStart, offset));
      continue;
    }
    if (offset + 1 >= buf.length) return null;
    const segmentLength = buf.readUInt16BE(offset);
    const segmentEnd = offset + segmentLength;
    if (segmentLength < 2 || segmentEnd > buf.length) return null;
    const payload = buf.subarray(offset + 2, segmentEnd);
    const metadataSegment = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!(metadataSegment && containsActiveMarkup(payload))) {
      parts.push(buf.subarray(markerStart, segmentEnd));
    }
    offset = segmentEnd;
  }

  const cleaned = Buffer.concat(parts);
  return cleaned.length >= 4 ? cleaned : null;
}

function jpegHasMarkupOutsideScan(buf: Buffer): boolean {
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) return true;
    offset += 1;
    while (offset < buf.length && buf[offset] === 0xff) offset += 1;
    if (offset >= buf.length) return true;
    const marker = buf[offset] ?? 0;
    offset += 1;
    if (marker === 0xda || marker === 0xd9) return false;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 1 >= buf.length) return true;
    const segmentLength = buf.readUInt16BE(offset);
    const segmentEnd = offset + segmentLength;
    if (segmentLength < 2 || segmentEnd > buf.length) return true;
    if (containsActiveMarkup(buf.subarray(offset + 2, segmentEnd))) return true;
    offset = segmentEnd;
  }
  return false;
}

function readGifSubBlocks(buf: Buffer, offset: number): number | null {
  let cursor = offset;
  while (cursor < buf.length) {
    const size = buf[cursor] ?? 0;
    cursor += 1 + size;
    if (cursor > buf.length) return null;
    if (size === 0) return cursor;
  }
  return null;
}

function gifColorTableBytes(packed: number): number {
  if ((packed & 0x80) === 0) return 0;
  return 3 * (1 << ((packed & 0x07) + 1));
}

function stripGifMetadata(buf: Buffer): Buffer | null {
  const header = buf.length >= 6 ? buf.subarray(0, 6).toString("ascii") : "";
  if ((header !== "GIF87a" && header !== "GIF89a") || buf.length < 13) return null;
  const globalColors = gifColorTableBytes(buf[10] ?? 0);
  let offset = 13 + globalColors;
  if (offset > buf.length) return null;
  const parts: Buffer[] = [buf.subarray(0, offset)];

  while (offset < buf.length) {
    const separator = buf[offset];
    if (separator === 0x3b) {
      parts.push(buf.subarray(offset, offset + 1));
      return Buffer.concat(parts);
    }
    if (separator === 0x2c) {
      if (offset + 10 > buf.length) return null;
      const localColors = gifColorTableBytes(buf[offset + 9] ?? 0);
      const lzwOffset = offset + 10 + localColors;
      if (lzwOffset >= buf.length) return null;
      const end = readGifSubBlocks(buf, lzwOffset + 1);
      if (end == null) return null;
      parts.push(buf.subarray(offset, end));
      offset = end;
      continue;
    }
    if (separator === 0x21) {
      if (offset + 2 > buf.length) return null;
      const label = buf[offset + 1];
      const end = readGifSubBlocks(buf, offset + 2);
      if (end == null) return null;
      const block = buf.subarray(offset, end);
      const isMetadata = label === 0xfe || label === 0x01 || label === 0xff;
      if (!(isMetadata && containsActiveMarkup(block))) parts.push(block);
      offset = end;
      continue;
    }
    return null;
  }

  return Buffer.concat(parts);
}

function gifHasMarkupOutsidePixels(buf: Buffer): boolean {
  const header = buf.length >= 6 ? buf.subarray(0, 6).toString("ascii") : "";
  if ((header !== "GIF87a" && header !== "GIF89a") || buf.length < 13) return true;
  let offset = 13 + gifColorTableBytes(buf[10] ?? 0);
  while (offset < buf.length) {
    const separator = buf[offset];
    if (separator === 0x3b) return false;
    if (separator === 0x2c) {
      if (offset + 10 > buf.length) return true;
      const lzwOffset = offset + 10 + gifColorTableBytes(buf[offset + 9] ?? 0);
      if (lzwOffset >= buf.length) return true;
      const end = readGifSubBlocks(buf, lzwOffset + 1);
      if (end == null) return true;
      offset = end;
      continue;
    }
    if (separator === 0x21) {
      if (offset + 2 > buf.length) return true;
      const label = buf[offset + 1];
      const end = readGifSubBlocks(buf, offset + 2);
      if (end == null) return true;
      if ((label === 0xfe || label === 0x01 || label === 0xff) && containsActiveMarkup(buf.subarray(offset, end))) {
        return true;
      }
      offset = end;
      continue;
    }
    return true;
  }
  return false;
}

function stripWebpMetadata(buf: Buffer): Buffer | null {
  if (buf.length < 12 || buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WEBP") {
    return null;
  }
  const chunks: Buffer[] = [];
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const type = buf.subarray(offset, offset + 4).toString("ascii");
    const size = buf.readUInt32LE(offset + 4);
    const dataEnd = offset + 8 + size;
    if (dataEnd > buf.length) return null;
    const paddedEnd = dataEnd + (size % 2);
    const payload = buf.subarray(offset + 8, dataEnd);
    const drop = !WEBP_PIXEL_CHUNKS.has(type) && (type === "XMP " || containsActiveMarkup(payload));
    if (!drop) chunks.push(buf.subarray(offset, Math.min(paddedEnd, buf.length)));
    offset = Math.min(paddedEnd, buf.length);
  }
  const body = Buffer.concat([Buffer.from("WEBP"), ...chunks]);
  const riffSize = Buffer.alloc(4);
  riffSize.writeUInt32LE(body.length, 0);
  return Buffer.concat([Buffer.from("RIFF"), riffSize, body]);
}

function webpHasMarkupOutsidePixels(buf: Buffer): boolean {
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const type = buf.subarray(offset, offset + 4).toString("ascii");
    const size = buf.readUInt32LE(offset + 4);
    const dataEnd = offset + 8 + size;
    if (dataEnd > buf.length) return true;
    if (!WEBP_PIXEL_CHUNKS.has(type) && containsActiveMarkup(buf.subarray(offset + 8, dataEnd))) return true;
    offset = dataEnd + (size % 2);
  }
  return false;
}

/**
 * Keeps a real raster image and removes metadata that can carry SVG or HTML.
 * Returns null when the bytes are not a JPEG, PNG, GIF, or WEBP.
 */
export function normalizeSafeRaster(buf: Buffer): { ext: RasterExt; bytes: Buffer } | null {
  const ext = sniffRasterExt(buf);
  if (!ext) return null;
  if (!containsActiveMarkup(buf)) return { ext, bytes: buf };

  const bytes =
    ext === ".png"
      ? stripPngMetadata(buf)
      : ext === ".jpg"
        ? stripJpegMetadata(buf)
        : ext === ".gif"
          ? stripGifMetadata(buf)
          : stripWebpMetadata(buf);
  if (!bytes || sniffRasterExt(bytes) !== ext) return null;

  const stillUnsafe =
    ext === ".png"
      ? pngHasMarkupOutsidePixels(bytes)
      : ext === ".jpg"
        ? jpegHasMarkupOutsideScan(bytes)
        : ext === ".gif"
          ? gifHasMarkupOutsidePixels(bytes)
          : webpHasMarkupOutsidePixels(bytes);
  if (stillUnsafe) return null;
  return { ext, bytes };
}

/** Real JPEG, PNG, GIF, or WEBP bytes, or null when the file is markup or unknown. */
export function safeRasterExtension(buf: Buffer): RasterExt | null {
  return normalizeSafeRaster(buf)?.ext ?? null;
}

/**
 * Rejects anything that is not a real JPEG, PNG, GIF, or WEBP,
 * including an SVG renamed to look like a photo.
 * Metadata such as a ChatGPT SVG thumbnail is removed from the returned bytes.
 */
export function assertSafeRasterImage(buf: Buffer, originalName: string): Buffer {
  const { ext } = slugifyBaseName(originalName);
  if (ext === ".svg") return sanitizeUploadedSvg(buf);
  const normalized = normalizeSafeRaster(buf);
  if (!normalized || normalized.ext !== ext) {
    throw new Error(IMAGE_UPLOAD_ERROR);
  }
  return normalized.bytes;
}

export async function uniqueUploadPath(originalName: string, now = new Date()): Promise<{ diskPath: string; publicUrl: string }> {
  const { base, ext } = slugifyBaseName(originalName);

  const y = String(now.getUTCFullYear());
  const mo = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const relDir = path.join("uploads", y, mo, d);
  const publicDir = path.join(getWebPublicDir(), relDir);
  await mkdir(publicDir, { recursive: true });

  let suffix = "";
  let n = 0;
  for (;;) {
    const fileName = `${base}${suffix}${ext}`;
    const diskPath = path.join(publicDir, fileName);
    try {
      await access(diskPath);
      n += 1;
      suffix = n === 1 ? "-2" : `-${n + 1}`;
    } catch {
      const publicUrl = `/${relDir.replace(/\\/g, "/")}/${fileName}`.replace(/\/+/g, "/");
      return { diskPath, publicUrl };
    }
  }
}

export async function saveUploadBuffer(diskPath: string, buf: Buffer): Promise<void> {
  await writeFile(diskPath, buf);
}
