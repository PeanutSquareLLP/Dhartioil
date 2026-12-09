/**
 * Curated list of public service pages (root URLs). Edit this file when you
 * add a new route under `app/(site)/(services)/<slug>/page.tsx`.
 */
export type SiteOffering = {
  /** URL path without leading slash, e.g. "odoo" -> /odoo */
  slug: string;
  title: string;
  summary: string;
};

export const SITE_OFFERINGS: SiteOffering[] = [
  {
    slug: "odoo",
    title: "Odoo",
    summary: "ERP implementation, customization, and support tailored to your operations.",
  },
];
