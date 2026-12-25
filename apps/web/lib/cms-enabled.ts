/**
 * CMS switch. Off by default: the site runs as a public, database-free website, and the blog,
 * admin, login and CMS APIs all answer 404. Set CMS_ENABLED=1 and rebuild to turn them back on.
 * The value is inlined at build time (see `env` in next.config.js), so client code can read it too.
 */
export const cmsEnabled = process.env.CMS_ENABLED === "1";

/** APIs that work without the CMS or a database. */
const PUBLIC_API_PATHS = new Set(["/api/csp-report"]);

export function isPublicApiPath(pathname: string): boolean {
  return PUBLIC_API_PATHS.has(pathname);
}

/** Pages that only exist while the CMS is on, with or without the locale prefix. */
export function isCmsPagePath(pathname: string): boolean {
  return /^(?:\/en)?\/(?:admin|login|blog)(?:\/|$)/i.test(pathname);
}
