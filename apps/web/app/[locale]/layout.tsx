import type { Metadata } from "next";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { CookieConsentProvider } from "@peanutsquare/plugin-consent";
import { SiteCookieBanner } from "@/components/cookie-consent/cookie-consent-banner";
import { MarketingTracker } from "@peanutsquare/plugin-marketing";
import { Providers } from "@/components/providers";
import { SiteAnalytics } from "@/components/site-analytics";
import { routing } from '@/i18n/routing';

import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";
import { getSiteBaseUrl } from "@/lib/site-url";
import { activeTheme } from "@/modules/themes/registry";
import { SiteBrandProvider } from "@/modules/themes/site-brand-context";
import { TawkWidget } from "@/components/tawk-widget";

const baseUrl = getSiteBaseUrl() || "http://localhost:3000";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getResolvedSiteBrand();
  const base = activeTheme.rootMetadata(baseUrl);
  const titleDefault = brand.siteName;
  // A theme can fix its own title ending (SAS uses "| SAS"); otherwise fall back to the site name.
  const themeTemplate =
    base.title && typeof base.title === "object" && "template" in base.title
      ? base.title.template
      : undefined;
  const description =
    brand.tagline ||
    (typeof base.description === "string" ? base.description : undefined) ||
    undefined;

  return {
    ...base,
    title: {
      default: titleDefault,
      template: themeTemplate || `%s | ${titleDefault}`,
    },
    description,
    openGraph: {
      ...base.openGraph,
      title: titleDefault,
      description,
      siteName: brand.siteName,
    },
    twitter: {
      ...base.twitter,
      title: titleDefault,
      description,
    },
    icons: brand.faviconUrl
      ? {
          icon: [{ url: brand.faviconUrl }],
          apple: [{ url: brand.faviconUrl }],
        }
      : base.icons ?? {
          icon: [{ url: "/favicon.ico" }],
          apple: [{ url: "/favicon.ico" }],
        },
  };
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  
  // Validate that the incoming locale is supported
  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  setRequestLocale(locale);
  const [messages, brand] = await Promise.all([getMessages(), getResolvedSiteBrand()]);

  return (
    <NextIntlClientProvider messages={messages}>
      {brand.stylesheets.map((href) => (
        <link key={href} rel="stylesheet" href={href} />
      ))}
      <SiteBrandProvider value={brand}>
        <CookieConsentProvider>
          <MarketingTracker />
          <SiteAnalytics />
          <Providers>{children}</Providers>
          {/* Tawk.to live chat: Admin → Plugins → Tawk.to live chat. Renders nothing while off. */}
          <TawkWidget />
          <SiteCookieBanner
            variant="simple"
            bannerText={activeTheme.cookieBanner.text}
            policyHref={activeTheme.cookieBanner.policyHref}
          />
        </CookieConsentProvider>
      </SiteBrandProvider>
    </NextIntlClientProvider>
  );
}

