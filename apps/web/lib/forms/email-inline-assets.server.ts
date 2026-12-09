import { access } from "fs/promises";
import path from "path";

import { getWebPublicDir } from "@/lib/media-upload-path";

import {
  escapeHtmlAttribute,
  normalizeStoredEmailAssetPath,
  resolveEmailAssetUrlForDelivery,
} from "./email-asset-url";

import type { EmailInlineAttachment } from "./confirmation-email-payload";

export type { EmailInlineAttachment } from "./confirmation-email-payload";

const HEADER_CID = "ps-email-header@peanutsquare";

/** Map `/uploads/…` public path to an on-disk file under `apps/web/public`. */
export async function getLocalUploadFilePath(
  storedPath: string | null | undefined,
): Promise<string | null> {
  const normalized = normalizeStoredEmailAssetPath(storedPath);
  if (!normalized || /^https?:\/\//i.test(normalized)) return null;

  const relative = normalized.replace(/^\//, "");
  const diskPath = path.join(getWebPublicDir(), relative);
  try {
    await access(diskPath);
    return diskPath;
  } catch {
    return null;
  }
}

function cidFromPath(publicPath: string): string {
  const slug = publicPath.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "-");
  return `ps-email-${slug}@peanutsquare`;
}

function isCidReference(value: string): boolean {
  return value.startsWith("cid:");
}

/**
 * Prefer CID embedding when the file exists locally (works in Gmail/Outlook without public hosting).
 * Otherwise fall back to an absolute https URL for delivery.
 */
export async function resolveHeaderImageForEmail(
  storedHeaderUrl: string | null,
): Promise<{ src: string | null; attachment: EmailInlineAttachment | null }> {
  if (!storedHeaderUrl?.trim()) return { src: null, attachment: null };

  const normalized = normalizeStoredEmailAssetPath(storedHeaderUrl);
  const diskPath = await getLocalUploadFilePath(normalized ?? storedHeaderUrl);

  if (diskPath && normalized) {
    const cid = HEADER_CID;
    return {
      src: `cid:${cid}`,
      attachment: {
        cid,
        path: diskPath,
        filename: path.basename(diskPath),
      },
    };
  }

  const absolute = resolveEmailAssetUrlForDelivery(storedHeaderUrl, {
    allowLoopback: false,
    preferHttps: true,
  });
  return { src: absolute, attachment: null };
}

/** Embed local `/uploads/…` images in HTML as CID attachments. */
export async function embedLocalImagesInEmailHtml(
  html: string,
): Promise<{ html: string; attachments: EmailInlineAttachment[] }> {
  if (!html.includes("<img")) {
    return { html, attachments: [] };
  }

  const attachments: EmailInlineAttachment[] = [];
  const cidByPath = new Map<string, string>();

  const rewritten = await replaceAsync(
    html,
    /<img\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>/gi,
    async (full, before, src, after) => {
      if (isCidReference(src)) return full;

      const normalized = normalizeStoredEmailAssetPath(src);
      const lookupPath = normalized ?? src;
      const diskPath = await getLocalUploadFilePath(lookupPath);

      if (diskPath && normalized) {
        let cid = cidByPath.get(normalized);
        if (!cid) {
          cid = cidFromPath(normalized);
          cidByPath.set(normalized, cid);
          attachments.push({
            cid,
            path: diskPath,
            filename: path.basename(diskPath),
          });
        }
        const safeSrc = escapeHtmlAttribute(`cid:${cid}`);
        return `<img${before} src="${safeSrc}"${after}>`;
      }

      const absolute = resolveEmailAssetUrlForDelivery(src, {
        allowLoopback: false,
        preferHttps: true,
      });
      if (!absolute) return "";
      const safeSrc = escapeHtmlAttribute(absolute);
      return `<img${before} src="${safeSrc}"${after}>`;
    },
  );

  return { html: rewritten, attachments };
}

async function replaceAsync(
  input: string,
  pattern: RegExp,
  replacer: (...args: string[]) => Promise<string>,
): Promise<string> {
  const parts: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);

  while ((match = global.exec(input)) !== null) {
    const prefix = input.slice(lastIndex, match.index);
    const replacement = await replacer(match[0], match[1] ?? "", match[2] ?? "", match[3] ?? "");
    parts.push(prefix, replacement);
    lastIndex = match.index + match[0].length;
  }
  parts.push(input.slice(lastIndex));
  return parts.join("");
}

export { HEADER_CID };
