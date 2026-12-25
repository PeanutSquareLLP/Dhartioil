import type { Metadata } from "next";
import { getSiteName } from "@/lib/site-identity";
import { activeTheme } from "@/modules/themes/registry";

export const metadata: Metadata = {
  title: { absolute: `Page not found | ${getSiteName()}` },
};

/** Root 404: `/404` and any address that no route matches. Public pages use app/[locale]/not-found.tsx. */
export default function RootNotFound() {
  const ThemeNotFound = activeTheme.NotFound;
  return ThemeNotFound ? <ThemeNotFound /> : null;
}
