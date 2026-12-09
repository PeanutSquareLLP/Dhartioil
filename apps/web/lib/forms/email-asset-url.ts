/**
 * Resolve and normalize image URLs for confirmation emails.
 * Stored values prefer root-relative `/uploads/…` paths; outgoing mail uses absolute public URLs.
 */

import { getSiteBaseUrl } from "@/lib/site-url";

const UPLOAD_PATH_PREFIX = "/uploads/";

/** Origins considered "this site" when stripping absolute URLs to relative paths. */
function getKnownSiteOrigins(): string[] {
  const raw = [
    process.env.SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.AUTH_URL,
    process.env.VERCEL_URL
      ? process.env.VERCEL_URL.startsWith("http")
        ? process.env.VERCEL_URL
        : `https://${process.env.VERCEL_URL}`
      : undefined,
  ];
  const origins: string[] = [];
  for (const item of raw) {
    const o = normalizeOrigin(item);
    if (o && !origins.includes(o)) origins.push(o);
  }
  origins.push("http://localhost:3000", "http://127.0.0.1:3000");
  return origins;
}

function normalizeOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const u = new URL(trimmed);
      return `${u.protocol}//${u.host}`;
    } catch {
      return null;
    }
  }
  try {
    const u = new URL(`https://${trimmed.replace(/\/$/, "")}`);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}
/** Public origin used to prefix root-relative asset paths (emails + admin preview). */
export function getPublicSiteOriginForEmail(): string {
  const base = getSiteBaseUrl();
  if (base) {
    const o = normalizeOrigin(base);
    if (o) return o;
  }
  const candidates = [
    process.env.SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL
      ? process.env.VERCEL_URL.startsWith("http")
        ? process.env.VERCEL_URL
        : `https://${process.env.VERCEL_URL}`
      : undefined,
    process.env.AUTH_URL,
  ];
  for (const c of candidates) {
    const origin = normalizeOrigin(c);
    if (origin) return origin;
  }
  return "http://localhost:3000";
}

export function isLoopbackOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return false;
  }
}

function isUnsafeAssetUrl(value: string): boolean {
  return (
    /^javascript:/i.test(value) ||
    /^data:/i.test(value) ||
    /^vbscript:/i.test(value) ||
    value.startsWith("//")
  );
}

/**
 * Normalize a stored header/image path: prefer `/uploads/…`, allow external https URLs.
 * Returns null when missing or invalid.
 */
export function normalizeStoredEmailAssetPath(url: string | null | undefined): string | null {
  const value = url?.trim();
  if (!value || isUnsafeAssetUrl(value)) return null;

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      const known = getKnownSiteOrigins();
      const origin = `${parsed.protocol}//${parsed.host}`;
      if (known.includes(origin) && parsed.pathname.startsWith(UPLOAD_PATH_PREFIX)) {
        return parsed.pathname + parsed.search;
      }
      return value;
    } catch {
      return null;
    }
  }

  let path = value;
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.includes("..")) return null;
  if (!path.startsWith(UPLOAD_PATH_PREFIX)) return null;
  return path;
}

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Resolve a stored path or URL to an absolute URL suitable for email clients and preview.
 * Returns null when the asset cannot be delivered (invalid, or loopback-only in production).
 */
function preferHttpsOrigin(origin: string): string {
  try {
    const u = new URL(origin);
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return origin;
    if (u.protocol === "http:") return `https://${u.host}`;
    return origin;
  } catch {
    return origin;
  }
}

export function resolveEmailAssetUrlForDelivery(
  url: string | null | undefined,
  options?: { allowLoopback?: boolean; preferHttps?: boolean },
): string | null {
  const normalized = normalizeStoredEmailAssetPath(url);
  if (!normalized) return null;

  if (/^https?:\/\//i.test(normalized)) {
    if (options?.preferHttps !== false && normalized.startsWith("http://")) {
      try {
        const u = new URL(normalized);
        if (!isLoopbackOrigin(`${u.protocol}//${u.host}`)) {
          return `https://${u.host}${u.pathname}${u.search}`;
        }
      } catch {
        /* keep original */
      }
    }
    return normalized;
  }

  let origin = getPublicSiteOriginForEmail();
  if (options?.preferHttps !== false) {
    origin = preferHttpsOrigin(origin);
  }
  const absolute = `${origin}${normalized}`;

  const allowLoopback = options?.allowLoopback ?? process.env.NODE_ENV !== "production";
  if (!allowLoopback && isLoopbackOrigin(origin)) {
    return null;
  }

  return absolute;
}

/** @deprecated Use resolveEmailAssetUrlForDelivery — kept for call sites that expect this name. */
export function toAbsoluteEmailAssetUrl(url: string | null | undefined): string | null {
  return resolveEmailAssetUrlForDelivery(url, { allowLoopback: true });
}

function rewriteImgSrcInHtml(
  html: string,
  mapSrc: (src: string) => string | null,
): string {
  if (!html.includes("<img")) return html;

  return html.replace(
    /<img\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>/gi,
    (full, before, src, after) => {
      const next = mapSrc(src);
      if (!next) return "";
      const safeSrc = escapeHtmlAttribute(next);
      return `<img${before} src="${safeSrc}"${after}>`;
    },
  );
}

/** Persist root-relative `/uploads/…` paths (strip same-site absolute URLs). */
export function normalizeEmailHtmlBodyForStorage(html: string): string {
  return rewriteImgSrcInHtml(html, (src) => {
    const normalized = normalizeStoredEmailAssetPath(src);
    return normalized ?? (/^https?:\/\//i.test(src) ? src : null);
  });
}

/** Rewrite `<img src="…">` in HTML email bodies to absolute public URLs for delivery. */
export function resolveEmailHtmlBodyAssets(html: string): string {
  return rewriteImgSrcInHtml(html, (src) =>
    resolveEmailAssetUrlForDelivery(src, { allowLoopback: true }),
  );
}
