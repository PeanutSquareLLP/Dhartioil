import type { MetadataRoute } from "next";
import { activeTheme } from "@/modules/themes/registry";

export const revalidate = 3600;

/** Sitemap entries come from the active site theme (modules/themes/<theme>/seo/sitemap.ts). */
export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return activeTheme.sitemap();
}
