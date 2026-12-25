import { cache } from "react";
import { cmsEnabled } from "@/lib/cms-enabled";
import { siteBrand } from "@/modules/themes/site-brand";
import type { ThemeBrand, ThemeImage } from "@/modules/themes/types";
import { getSiteIdentity, type SiteIdentityRow } from "./settings";

export type ResolvedSiteBrand = ThemeBrand & {
  /** Short supporting line under the site name (optional). */
  readonly tagline: string;
  /** Favicon / browser tab icon URL; null means theme / browser default. */
  readonly faviconUrl: string | null;
};

function withSrc(image: ThemeImage, src: string | null | undefined, altFallback: string): ThemeImage {
  const next = src?.trim();
  if (!next) return image;
  return { ...image, src: next, alt: altFallback || image.alt };
}

export function resolveSiteBrandFromRow(
  row: SiteIdentityRow | null,
  base: ThemeBrand = siteBrand,
): ResolvedSiteBrand {
  const siteName = row?.siteTitle?.trim() || base.siteName;
  const logoAlt = `${siteName} Logo`;

  return {
    ...base,
    siteName,
    tagline: row?.tagline?.trim() || "",
    logo: withSrc(base.logo, row?.logoUrl, logoAlt),
    footerLogo: withSrc(base.footerLogo, row?.footerLogoUrl, logoAlt),
    faviconUrl: row?.faviconUrl?.trim() || null,
  };
}

/** Theme brand with Site Identity DB overrides applied. Safe when the table is missing. */
export const getResolvedSiteBrand = cache(async function getResolvedSiteBrand(): Promise<ResolvedSiteBrand> {
  if (!cmsEnabled) return resolveSiteBrandFromRow(null);
  try {
    const row = await getSiteIdentity();
    return resolveSiteBrandFromRow(row);
  } catch {
    return resolveSiteBrandFromRow(null);
  }
});

/** Absolute URL for structured data / OG when the brand path is site-relative. */
export function absoluteBrandAssetUrl(src: string, baseUrl: string): string {
  const trimmed = src.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = baseUrl.replace(/\/$/, "");
  return trimmed.startsWith("/") ? `${base}${trimmed}` : `${base}/${trimmed}`;
}
