/**
 * Public marketing analytics IDs (NEXT_PUBLIC_* only — safe for the client bundle).
 * Extend `AnalyticsProviderId` + `getEnabledSiteAnalyticsProviders()` when adding vendors.
 */
export type AnalyticsProviderId = "gtm" | "ga4" | "hotjar" | "meta_pixel";

export type SiteAnalyticsConfig = {
  gtmContainerId: string | null;
  gaMeasurementId: string | null;
  hotjarSiteId: string | null;
  metaPixelId: string | null;
};

/** Only accept well-formed IDs so a typo (e.g. a GA4 property number in GTM_ID) cannot load an empty container and silently disable GA4. */
const GTM_ID_RE = /^GTM-[A-Z0-9]{4,12}$/;
const GA_ID_RE = /^G-[A-Z0-9]{4,16}$/;

function validId(raw: string | undefined, re: RegExp): string | null {
  const v = raw?.trim().replace(/^["']|["']$/g, "").toUpperCase();
  return v && re.test(v) ? v : null;
}

export function readSiteAnalyticsConfig(): SiteAnalyticsConfig {
  return {
    gtmContainerId: validId(process.env.NEXT_PUBLIC_GTM_ID, GTM_ID_RE),
    gaMeasurementId: validId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID, GA_ID_RE),
    hotjarSiteId: process.env.NEXT_PUBLIC_HOTJAR_ID?.trim() || null,
    metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || null,
  };
}

export function getEnabledSiteAnalyticsProviders(config: SiteAnalyticsConfig): AnalyticsProviderId[] {
  const out: AnalyticsProviderId[] = [];
  if (config.gtmContainerId) out.push("gtm");
  if (config.gaMeasurementId) out.push("ga4");
  if (config.hotjarSiteId) out.push("hotjar");
  if (config.metaPixelId) out.push("meta_pixel");
  return out;
}
