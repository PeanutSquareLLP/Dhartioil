import { randomBytes } from "crypto";
import { mkdir, stat, writeFile } from "fs/promises";
import path from "path";

import { getWebPublicDir } from "@/lib/media-upload-path";

const ALLOWED_EXT = new Set([".pdf", ".doc", ".docx"]);
const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  // Browsers sometimes omit or misreport Word MIME types. Bytes are checked separately.
  "application/octet-stream",
]);

export const CAREER_CV_MAX_BYTES = 5 * 1024 * 1024;
/** Legacy files still on disk under public/. Direct HTTP access is rewritten to a 404 before public/ is served. */
export const CAREER_CV_UPLOAD_PREFIX = "/uploads/career-cvs/";
/** New files. Not under public/, so Next does not serve them. */
export const CAREER_CV_PRIVATE_PREFIX = "private/career-cvs/";

export function validateCareerCvExt(filename: string): { ext: string; base: string } | null {
  const m = filename.match(/(\.[^./\\]+)$/);
  const ext = (m?.[1] ?? "").toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return null;
  const basePart = (m?.[1] ? filename.slice(0, -m[1].length) : filename).trim() || "cv";
  const base = basePart
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return { ext, base: base || "cv" };
}

export function isAllowedCareerCvMime(mime: string): boolean {
  if (!mime || mime === "application/octet-stream") return true;
  return ALLOWED_MIME.has(mime);
}

export function careerCvBytesMatchExt(ext: string, buf: Buffer): boolean {
  if (ext === ".pdf") {
    return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (ext === ".doc") {
    return (
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0 &&
      buf[4] === 0xa1 &&
      buf[5] === 0xb1 &&
      buf[6] === 0x1a &&
      buf[7] === 0xe1
    );
  }
  if (ext === ".docx") {
    return (
      buf.length >= 4 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) &&
      (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08)
    );
  }
  return false;
}

export function isStoredCareerCvRef(value: string): boolean {
  if (!value || value.includes("..") || value.includes("\0") || value.includes("\\")) return false;
  return value.startsWith(CAREER_CV_PRIVATE_PREFIX) || value.startsWith(CAREER_CV_UPLOAD_PREFIX);
}

/** @deprecated Use isStoredCareerCvRef. Kept for callers that still say "public URL". */
export function isCareerCvPublicUrl(url: string): boolean {
  return isStoredCareerCvRef(url);
}

function webAppRoot(): string {
  const cwd = process.cwd();
  if (path.basename(cwd) === "web") return cwd;
  return path.join(cwd, "apps", "web");
}

export function getCareerCvPrivateRoot(): string {
  return path.join(webAppRoot(), "private", "career-cvs");
}

function isInsideDir(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/** Maps a stored CV reference to a disk path. Rejects traversal. */
export function resolveCareerCvDiskPath(stored: string): string | null {
  if (!isStoredCareerCvRef(stored)) return null;

  if (stored.startsWith(CAREER_CV_UPLOAD_PREFIX)) {
    const root = path.join(getWebPublicDir(), "uploads", "career-cvs");
    const disk = path.resolve(getWebPublicDir(), stored.slice(1));
    return isInsideDir(root, disk) ? disk : null;
  }

  const root = getCareerCvPrivateRoot();
  const relative = stored.slice(CAREER_CV_PRIVATE_PREFIX.length);
  const disk = path.resolve(root, relative);
  return isInsideDir(root, disk) ? disk : null;
}

export function careerCvContentType(ext: string): string {
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".doc") return "application/msword";
  if (ext === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

export async function saveCareerCvBuffer(
  originalName: string,
  buf: Buffer,
  now = new Date(),
): Promise<{ diskPath: string; storageKey: string }> {
  const parsed = validateCareerCvExt(originalName);
  if (!parsed) throw new Error("CV must be a PDF or Word document (.pdf, .doc, .docx)");
  if (buf.byteLength > CAREER_CV_MAX_BYTES) {
    throw new Error("CV file must be 5 MB or smaller");
  }
  if (!careerCvBytesMatchExt(parsed.ext, buf)) {
    throw new Error("CV must be a PDF or Word document (.pdf, .doc, .docx)");
  }

  const { ext, base } = parsed;
  const y = String(now.getUTCFullYear());
  const mo = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const relDir = path.join(y, mo, d);
  const dir = path.join(getCareerCvPrivateRoot(), relDir);
  await mkdir(dir, { recursive: true });

  const fileName = `${base}-${randomBytes(8).toString("hex")}${ext}`;
  const diskPath = path.join(dir, fileName);
  await writeFile(diskPath, buf);
  const storageKey = `${CAREER_CV_PRIVATE_PREFIX}${relDir.replace(/\\/g, "/")}/${fileName}`;
  return { diskPath, storageKey };
}

export async function careerCvFileExists(diskPath: string): Promise<boolean> {
  try {
    const info = await stat(diskPath);
    return info.isFile();
  } catch {
    return false;
  }
}
