# apps/web — PeanutSquare Marketing Site

Next.js 16 (App Router) marketing website + admin CMS for PeanutSquare.

> For monorepo-level setup, database, deployment, and environment variables see the [root README](../../README.md).

## Quick start

```sh
# from repo root
bun run dev        # starts all apps (web on :3000)
bun run dev:web    # web only
```

Open [http://localhost:3000](http://localhost:3000).  
Admin panel: [http://localhost:3000/admin](http://localhost:3000/admin).

---

## Directory structure

```
app/
  [locale]/           Locale-prefixed routes (en / fr / de / es)
    (site)/
      (marketing)/    Public marketing pages
      (services)/     Odoo service detail pages
  admin/              Admin CMS (auth-protected)
  api/                API routes (blog runners, contact, cron jobs)

components/
  (shared UI only — site chrome lives under themes)

modules/
  themes/                One folder per website, picked by SITE_THEME (see docs/THEMES.md)
    active.ts            Known theme ids + the active one
    route.tsx            themePage(): route files delegate to the active theme's page
    registry.ts          Server-side theme registry (SEO, sitemap, robots, llms.txt)
    site-chrome.ts       Active theme's header/footer/marketing chrome (client-safe)
    sas/                 SAS site (sas.peanutsquare.com): pages, chrome, copy, data, SEO, redirects
      components/
        sas-header.tsx   SAS site header
        sas-footer.tsx   SAS site footer
    shared/              Parts every site uses: free tools, consultation form, FAQ section
    peanutsquare/        Peanut Square template sections (careers, blog, case studies)

public/
  themes/peanutsquare/   Vendor CSS, images, fonts
  uploads/               User-uploaded media (blog images, etc.)
```

---

## i18n (Internationalisation)

Supported locales: **en**, **fr**, **de**, **es**.

Message files live at `messages/<locale>.json`, namespaced by feature:

| Namespace | Used by |
|-----------|---------|
| `Header` | Legacy nav labels (unused; SAS header is hardcoded) |
| `Footer` | Legacy footer labels (unused; SAS footer is hardcoded) |
| `Blog` | Blog listing / search UI |
| `CaseStudyLayout` | Case study page labels |

### Translation convention (mandatory)

**Every** new string must be added to **all four** locale files in the same commit. Never add a key to only one file.

---

## Header & Navigation

Source: `modules/themes/sas/components/sas-header.tsx`

### Current nav structure (SAS)

SAS chrome is used site-wide. Nav items are defined in `sas-header.tsx` (Apps, Industries, Resources, Pricing, About, Contact, Schedule Demo).

### Legacy Peanut Square nav (removed)

Previous main-site header lived at `components/layout/Header.tsx` and is deleted. Historical structure for reference:

| # | Label | Behaviour | href |
|---|-------|-----------|------|
| 1 | **Odoo Services** | Dropdown → navigates to parent | `/odoo-services` |
| 2 | **Services** | Dropdown → label only (not clickable) | `#` |
| 3 | **Case Studies** | Plain link | `/case-studies` |
| 4 | **About Us** | Plain link | `/about` |
| 5 | **Resources** | Dropdown → label only (not clickable) | `#` |
| 6 | **Contact Us** | Plain link | `/contact` |

**Odoo Services** dropdown: Odoo ERP, Odoo Implementation, Odoo Customization, Odoo Development, Odoo Support, Odoo Consulting, Odoo Migration.

**Services** dropdown: Android Development, Web Development, React Native Development.

**Resources** dropdown: Blog, Careers.

### Non-clickable parent label pattern

`href: "#"` → renders as a `<span>` (no navigation, dropdown-only on hover).  
A real `href` → renders as a `<Link>` that navigates on click AND shows dropdown on hover.

### How translations work in the header

- **Top-level labels**: translated by `getLocalizedNavLabel(item)` switching on `item.id`
- **Dropdown child labels**: translated by `getLocalizedChildLabel(child)` using `child.translationKey`

### Adding a new nav item — checklist

- [ ] Add entry to `DEFAULT_HEADER_NAV` with a unique `id`
- [ ] Set `translationKey` on every child item
- [ ] Add `case "your-id": return t("YourKey");` in `getLocalizedNavLabel`
- [ ] Add `"YourKey"` (and all child keys) to **all four** `messages/*.json` files
- [ ] Update this README + root README Changelog

---

## Responsive layout — mobile header fix

The vendor CSS (`public/themes/peanutsquare/css/peanutsquare-scoped.css`) sets `margin-bottom: -104px` on the header at `≤ 991px`, causing it to overlap the first section below by 104px.

All hero section types compensate with `padding-top: ≥ 115px !important` at `≤ 991px` in `app/globals.css`:

| Hero class | Pages |
|---|---|
| `section-hero.hero-section-home` | Home |
| `section-hero.v1` | About, Case Studies, Contact, Careers |
| `section-hero.v2.service-hero` | Odoo service detail pages |
| `section-hero.v2` (no `.service-hero`) | Case study detail pages |

If a new page's hero content is hidden behind the header on mobile, add:

```css
@media (max-width: 991px) {
  .peanutsquare-theme-root .section-hero.your-class {
    padding-top: 115px !important;
    min-height: auto !important;
  }
}
```

---

## Open Graph (OG) Images

The website uses static Open Graph (OG) and Twitter card images located under `/public/themes/peanutsquare/images/og/`.

### Configuration and Mapping

- **Default Layout**: Default fallback Open Graph images are defined in `app/[locale]/layout.tsx` using `/themes/peanutsquare/images/og/home.png`.
- **Marketing & Main Pages**: Explicitly configured in each page's `metadata` object pointing to their respective static files under `/themes/peanutsquare/images/og/` (e.g. `about.png`, `services.png`, etc.).
- **Individual Case Studies**: Resolved in `generateMetadata` inside `app/[locale]/(site)/case-studies/[slug]/page.tsx`. Specific case studies with custom assets map to their dedicated images matching their slug (e.g. `/themes/peanutsquare/images/og/prismatek-erp.png`, `/themes/peanutsquare/images/og/client-talk-voip.png`), and all other case studies default to `/themes/peanutsquare/images/og/case-studies.png`.

---

## Case studies

Case study content files live at:

```
modules/themes/peanutsquare/case-studies/content/<slug>.ts
```

Each file exports a case study object with a `hidden` boolean. Hidden case studies are excluded from the listing and redirect to `/case-studies` if accessed directly.

Layout types: `DefaultLayout`, `SliderLayout`, `OttLayout` (in `modules/themes/peanutsquare/case-studies/layouts/`).

---

## Admin CMS

Routes under `/admin` are protected by NextAuth. Use the seeded admin credentials to log in.

Key admin sections:

| Route | Purpose |
|-------|---------|
| `/admin/posts` | Blog post management |
| `/admin/blog-runners` | AI blog runner configuration |
| `/admin/services` | Services management |
| `/admin/smm` | Social media manager agents |

---

## Changelog

| Date | Summary |
|------|---------|
| 2026-07-02 | Static OG Images mapped for fallbacks, main marketing pages, and individual case studies. |
| 2026-07-02 | Nav: Careers → Resources; added Services dropdown; full i18n for all nav dropdown children |
| 2026-07-02 | Mobile hero fix: all 4 hero types get `padding-top: 115px` at ≤ 991px |
| 2026-07-02 | Case study 404 fix |
