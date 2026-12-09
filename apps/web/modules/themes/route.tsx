import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ACTIVE_THEME_ID, type ThemeId } from "./active";

/**
 * What a theme page module (`modules/themes/<theme>/pages/<page>.tsx`) exports: the page
 * component plus either static `metadata` or `generateMetadata`, and optionally
 * `generateStaticParams`. These are the same exports a Next.js page file has.
 */
/** Pages that only redirect or call notFound() return nothing. */
type PageResult = ReactNode | Promise<ReactNode> | void | Promise<void>;

export type ThemePageModule<P> = {
  readonly default: (props: P) => PageResult;
  readonly metadata?: Metadata;
  readonly generateMetadata?: (props: P, parent: ResolvingMetadata) => Metadata | Promise<Metadata>;
  readonly generateStaticParams?: () => unknown[] | Promise<unknown[]>;
};

function ThemePageMissing(): never {
  notFound();
}

/**
 * Picks the active theme's implementation of one route.
 *
 * Route files in app/ list the themes that implement them:
 *
 *   import * as sas from "@/modules/themes/sas/pages/pricing";
 *   const page = themePage({ sas });
 *   export const generateMetadata = page.generateMetadata;
 *   export default page.Page;
 *
 * A theme that does not implement a route gets a 404 for it. Route segment config
 * (`dynamic`, `revalidate`, `runtime`) must stay as literals in the route file, because Next.js
 * reads them statically.
 */
export function themePage<P>(impls: Partial<Record<ThemeId, ThemePageModule<P>>>) {
  const mod = impls[ACTIVE_THEME_ID];
  const Page: (props: P) => PageResult = mod ? mod.default : ThemePageMissing;
  async function generateMetadata(props: P, parent: ResolvingMetadata): Promise<Metadata> {
    if (!mod) return {};
    if (mod.generateMetadata) return mod.generateMetadata(props, parent);
    return mod.metadata ?? {};
  }
  async function generateStaticParams(): Promise<unknown[]> {
    return mod?.generateStaticParams ? mod.generateStaticParams() : [];
  }
  return { Page, generateMetadata, generateStaticParams };
}
