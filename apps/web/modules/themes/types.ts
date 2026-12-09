import type { ComponentType, ReactNode } from "react";
import type { Metadata, MetadataRoute } from "next";

/**
 * The contract every site theme implements. See docs/THEMES.md.
 *
 * Client-safe parts (brand, chrome) live in `<theme>/brand.ts` and `<theme>/chrome.ts` so client
 * components can import them. Server-only parts (SEO, sitemap, robots, llms.txt) live in
 * `<theme>/theme.ts`. Pages live in `<theme>/pages/*` and are wired up by the thin route files in
 * `app/`, which pick the active theme's module with `themePage()` from `modules/themes/route`.
 */

export type ThemeImage = {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

/** Brand data. Client-safe: plain values only. */
export type ThemeBrand = {
  /** Short site name, used in titles and Open Graph `siteName`. */
  readonly siteName: string;
  /** Product or site name as shown to visitors. */
  readonly productName: string;
  /** Company that publishes the site. */
  readonly legalName: string;
  /** Header logo. */
  readonly logo: ThemeImage;
  /** Footer logo (often a light variant). */
  readonly footerLogo: ThemeImage;
  /** Logo for the CMS admin sidebar (MR !170 will read this instead of a hardcoded path). */
  readonly adminLogo: ThemeImage;
  /** Brand colours. Mirrors the CSS variables in the theme stylesheet. */
  readonly colors: {
    readonly primary: string;
    readonly primaryHover: string;
    readonly primaryLight: string;
  };
  /** Default social share image (site-relative). */
  readonly ogImage: string;
  /** Folder under public/ that holds per-page OG screenshots (`<dir>/<slug>.jpg|png`). */
  readonly ogImageDir: string;
  /**
   * Public URL prefixes this theme serves its static files from. Files stay at these paths so
   * existing image URLs (and search engine image indexes) do not change.
   */
  readonly publicAssetPrefixes: readonly string[];
  /** Global stylesheets linked from the locale layout, in order. */
  readonly stylesheets: readonly string[];
};

/** Site chrome. Client-safe components. */
export type ThemeChrome = {
  readonly Header: ComponentType;
  readonly Footer: ComponentType;
  /** Wraps every page under app/[locale]/(site)/(marketing). */
  readonly MarketingChrome: ComponentType<{ children: ReactNode }>;
};

/** Server-side parts of a theme. */
export type SiteTheme = {
  readonly id: string;
  readonly brand: ThemeBrand;
  /** Default metadata for app/[locale]/layout.tsx (title template, description, OG/Twitter). */
  readonly rootMetadata: (baseUrl: string) => Metadata;
  /** Cookie banner copy. */
  readonly cookieBanner: { readonly text: string; readonly policyHref: string };
  /**
   * 404 slot. When set, app/[locale]/not-found.tsx renders it. Leave unset to keep Next's
   * default 404 for that theme.
   */
  readonly NotFound?: ComponentType;
  readonly sitemap: () => Promise<MetadataRoute.Sitemap>;
  readonly robots: () => MetadataRoute.Robots;
  readonly llmsTxt: () => Promise<string>;
};
