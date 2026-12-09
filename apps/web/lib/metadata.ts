import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { siteBrand } from "@/modules/themes/site-brand";

/**
 * Resolves the absolute path to the public directory.
 * Works both when running from workspace root or inside apps/web.
 */
function getPublicDir() {
  const cwd = process.cwd();
  if (cwd.endsWith("web")) {
    return path.join(cwd, "public");
  }
  return path.join(cwd, "apps/web/public");
}

function mimeForImageUrl(url: string): string {
  const lower = url.toLowerCase().split("?")[0] ?? url;
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function resolveThemeOgPath(imageSlug: string): string | null {
  const publicDir = getPublicDir();
  const jpgRel = `${siteBrand.ogImageDir}/${imageSlug}.jpg`;
  const pngRel = `${siteBrand.ogImageDir}/${imageSlug}.png`;

  if (fs.existsSync(path.join(publicDir, jpgRel))) {
    return `/${jpgRel}`;
  }
  if (fs.existsSync(path.join(publicDir, pngRel))) {
    return `/${pngRel}`;
  }
  return null;
}

/** True when the URL is a raster format preferred by social crawlers. */
export function isRasterOgImageUrl(url: string): boolean {
  const lower = url.toLowerCase().split("?")[0] ?? url;
  return /\.(png|jpe?g|webp|gif)$/i.test(lower);
}

/**
 * Prefer a raster hero image; if hero is SVG, use the first raster section image.
 */
export function resolveAppOgImageUrl(input: {
  heroImage?: string;
  sections?: readonly { image?: string }[];
}): string | undefined {
  const hero = input.heroImage?.trim();
  if (hero && isRasterOgImageUrl(hero)) return hero;

  for (const section of input.sections ?? []) {
    const img = section.image?.trim();
    if (img && isRasterOgImageUrl(img)) return img;
  }

  // Last resort: allow SVG hero so something shows (platforms may ignore it)
  return hero || undefined;
}

export type GetOgMetadataOptions = {
  /** Absolute or site-relative image URL (e.g. app hero or blog featured image). */
  imageUrl?: string;
  /**
   * When true, `imageUrl` wins over the theme og/{slug} file.
   * Default false: screenshot/theme file wins, then imageUrl, then home.jpg.
   */
  preferImageUrl?: boolean;
  /**
   * Optional OG site name. Prefer omitting so `[locale]/layout` can supply the
   * Site Identity DB override via metadata merge.
   */
  siteName?: string;
};

/**
 * Returns the openGraph and twitter metadata configurations for a given image filename.
 * Preference order (default): theme og/{slug}.jpg|.png → options.imageUrl → home.jpg.
 * With preferImageUrl: options.imageUrl → theme file → home.jpg.
 */
export function getOgMetadata(
  imageSlug: string,
  title: string,
  description?: string,
  options?: GetOgMetadataOptions,
): Metadata {
  const themeImage = resolveThemeOgPath(imageSlug);
  const override = options?.imageUrl?.trim() || null;
  const finalImage = options?.preferImageUrl
    ? override || themeImage || siteBrand.ogImage
    : themeImage || override || siteBrand.ogImage;

  const mimeType = mimeForImageUrl(finalImage);

  return {
    description,
    openGraph: {
      title,
      description,
      // Omit static siteBrand.siteName so layout's DB-backed siteName is kept.
      ...(options?.siteName ? { siteName: options.siteName } : {}),
      images: [
        {
          url: finalImage,
          width: 1120,
          height: 630,
          alt: title,
          type: mimeType,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [finalImage],
    },
  };
}
