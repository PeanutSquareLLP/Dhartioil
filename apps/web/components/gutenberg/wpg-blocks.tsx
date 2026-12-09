"use client";

import loadable from "@loadable/component";
import type { ComponentType } from "react";
import type { IWPGBlocksProps } from "react-gutenberg";

/**
 * Lazy-loads `react-gutenberg` for WordPress block JSON. SSR off.
 * Import `react-gutenberg/default.css` where you render blocks.
 * See `types/react-sfc-shim.d.ts` for React 19 compatibility.
 */
export const WPGutenbergBlocks = loadable<IWPGBlocksProps>(
  () => import("react-gutenberg").then((m) => ({ default: m.default as ComponentType<IWPGBlocksProps> })),
  {
    ssr: false,
    fallback: <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Loading blocks…</div>,
  },
);
