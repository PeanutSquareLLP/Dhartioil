# Blog and root URL policy

- **Posts** are served only under `/blog/[slug]`. There is no root `app/[slug]` route for posts, so marketing pages at `/about`, `/contact`, `/odoo`, etc. never compete with blog URLs.
- **Reserved root segments** used by the app are listed in `lib/reserved-root-slugs.ts`. When adding new first-segment routes, update that list so a future root dynamic route can block collisions.

- **Case studies** use the prefix `/case-studies/` with one static folder per story (`/case-studies/sample-retail-build`, etc.). They are not loaded from the database on the public site.
