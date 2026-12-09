import type { Metadata } from "next";
import { getSiteName } from "@/lib/site-identity";
import { activeTheme } from "@/modules/themes/registry";
import { NotFoundDocumentTitle } from "./not-found-document-title";

const title = `Page not found | ${getSiteName()}`;

export const metadata: Metadata = {
  title: {
    absolute: title,
  },
};

/** Shown when a public page calls notFound(). Admin misses stay on Next's own 404. */
export default function NotFound() {
  const ThemeNotFound = activeTheme.NotFound;
  if (!ThemeNotFound) return null;

  return (
    <>
      <NotFoundDocumentTitle title={title} />
      <ThemeNotFound />
    </>
  );
}
