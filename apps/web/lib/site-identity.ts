/**
 * Fallback site name when SITE_NAME is not set in the server env.
 */
const BRANCH_DEFAULT_SITE_NAME = "Dharti Industries — House of Bhumi";

export function getSiteName(): string {
  return process.env.SITE_NAME?.trim() || BRANCH_DEFAULT_SITE_NAME;
}
