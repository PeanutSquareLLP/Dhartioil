/**
 * Root URL segments reserved for static marketing and service routes.
 * Blog posts stay under `/blog/[slug]` so they never collide with these.
 *
 * If you add `app/[slug]/page.tsx` for root-level posts later, denylist these
 * slugs inside that route before resolving a post.
 */
export const RESERVED_ROOT_SLUGS = [
  "about",
  "contact",
  "services",
  "blog",
  "case-studies",
  "clients",
  "login",
  "admin",
  "api",
  "content-pages",
  "tools",
  // Example static service routes (keep in sync with app/(site)/(services)/*)
  "viasocket",
  "integrations",
] as const;

export type ReservedRootSlug = (typeof RESERVED_ROOT_SLUGS)[number];

export function isReservedRootSlug(segment: string): boolean {
  return (RESERVED_ROOT_SLUGS as readonly string[]).includes(segment);
}
