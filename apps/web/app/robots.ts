import type { MetadataRoute } from "next";
import { activeTheme } from "@/modules/themes/registry";

/** Served per deployment from the active site theme (modules/themes/<theme>/seo/robots.ts). */
export default function robots(): MetadataRoute.Robots {
  return activeTheme.robots();
}
