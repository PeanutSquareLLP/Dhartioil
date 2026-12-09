# Static marketing pages

## Adding a new service page (copy workflow)

1. Duplicate the folder `app/(site)/(services)/odoo/` to `app/(site)/(services)/<your-slug>/`.
2. Edit `page.tsx`: adjust layout, sections, and **static** copy for that offering.
3. Add an entry to `site-offerings.ts` so the homepage, `/services`, and footer list stay in sync.
4. Add `<your-slug>` to `lib/reserved-root-slugs.ts` if you will ever add root-level dynamic routes that must not capture it.

## Route groups

- `(site)` — shared shell only; does not appear in the URL.
- `(marketing)` — home, about, contact, services index.
- `(services)` — one folder per root service URL (`/odoo`, etc.).

URLs are always flat: `/about`, `/odoo`, not `/services/odoo`.

## Adding a new case study page (copy workflow)

1. Duplicate `app/(site)/case-studies/sample-retail-build/` to `app/(site)/case-studies/<your-slug>/`.
2. Edit `page.tsx` with static copy, metadata, and optional JSON-LD.
3. Add an entry to `site-case-studies.ts` so `/case-studies` lists the new story.
