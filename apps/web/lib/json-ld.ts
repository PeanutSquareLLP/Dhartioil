/**
 * Site-neutral Schema.org JSON-LD helpers (FAQ, breadcrumbs).
 * Brand-specific JSON-LD (Organization, SoftwareApplication, price offers, Article publisher,
 * Product brand, WebSite) lives in each theme, e.g. modules/themes/sas/seo/json-ld.ts.
 */

export const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.peanutsquare.com";

export function getFaqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function getBreadcrumbsJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path.startsWith("http") ? item.path : `${BASE_URL}${item.path}`,
    })),
  };
}
