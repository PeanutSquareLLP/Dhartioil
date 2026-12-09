"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ResolvedSiteBrand } from "@/lib/site-identity/resolve";
import { siteBrand } from "./site-brand";

const SiteBrandContext = createContext<ResolvedSiteBrand | null>(null);

const themeFallback: ResolvedSiteBrand = {
  ...siteBrand,
  tagline: "",
  faviconUrl: null,
};

export function SiteBrandProvider({
  value,
  children,
}: {
  value: ResolvedSiteBrand;
  children: ReactNode;
}) {
  return <SiteBrandContext.Provider value={value}>{children}</SiteBrandContext.Provider>;
}

/** Resolved brand (DB overrides + theme defaults). Falls back to static theme brand. */
export function useResolvedSiteBrand(): ResolvedSiteBrand {
  return useContext(SiteBrandContext) ?? themeFallback;
}
