"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { useCookieConsentOptional } from "@peanutsquare/plugin-consent";
import { readSiteAnalyticsConfig } from "@/lib/site-analytics";
import { trackMetaPageView } from "@/lib/tracking/client";

/**
 * Loads GTM, GA4 (standalone), Hotjar, and Meta Pixel when env IDs are set
 * and the visitor has granted the matching consent category.
 * Prefer sending GA4 through GTM in production to avoid double pageviews.
 * Skips `/admin` and `/login` so staff flows are not tagged.
 */
export function SiteAnalytics() {
  const pathname = usePathname();
  const cfg = useMemo(() => readSiteAnalyticsConfig(), []);
  const consentCtx = useCookieConsentOptional();
  const consent = consentCtx?.consent;
  const hydrated = consentCtx?.hydrated ?? false;
  const prevPathRef = useRef<string | null>(null);

  const analyticsOk = Boolean(hydrated && consent?.decided && consent.analytics);
  const marketingOk = Boolean(hydrated && consent?.decided && consent.marketing);

  const isStaffRoute =
    pathname?.includes("/admin") || pathname === "/login" || pathname?.endsWith("/login");

  useEffect(() => {
    if (isStaffRoute || !marketingOk || !cfg.metaPixelId) return;
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname ?? "";
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname ?? "";
    trackMetaPageView();
  }, [pathname, marketingOk, cfg.metaPixelId, isStaffRoute]);

  if (isStaffRoute) {
    return null;
  }

  if (!hydrated) {
    return null;
  }

  const hasAnyId =
    cfg.gtmContainerId || cfg.gaMeasurementId || cfg.hotjarSiteId || cfg.metaPixelId;
  if (!hasAnyId) {
    return null;
  }

  if (!analyticsOk && !marketingOk) {
    return null;
  }

  return (
    <>
      {analyticsOk && cfg.gtmContainerId ? (
        <>
          <Script id="gtm-base" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer',${JSON.stringify(cfg.gtmContainerId)});`}
          </Script>
          <noscript>
            <iframe
              title="Google Tag Manager"
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(cfg.gtmContainerId)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      ) : null}

      {analyticsOk && cfg.gaMeasurementId && !cfg.gtmContainerId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.gaMeasurementId)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-config" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());gtag('config', ${JSON.stringify(cfg.gaMeasurementId)});`}
          </Script>
        </>
      ) : null}

      {analyticsOk && cfg.hotjarSiteId && !Number.isNaN(Number(cfg.hotjarSiteId)) ? (
        <Script id="hotjar" strategy="afterInteractive">
          {`(function(h,o,t,j,a,r){
h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};
h._hjSettings={hjid:${Number(cfg.hotjarSiteId)},hjsv:6};
a=o.getElementsByTagName('head')[0];
r=o.createElement('script');r.async=1;
r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;
a.appendChild(r);
})(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');`}
        </Script>
      ) : null}

      {marketingOk && cfg.metaPixelId ? (
        <>
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(cfg.metaPixelId)});
fbq('track', 'PageView');`}
          </Script>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element -- Meta Pixel fallback */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${encodeURIComponent(cfg.metaPixelId)}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      ) : null}
    </>
  );
}
