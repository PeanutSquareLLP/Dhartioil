import { getSiteBaseUrl } from "@/lib/site-url";

/** Public Content API base URL for admin UI and partner connectors. */
export function getContentApiBaseUrl(): string {
  const raw = getSiteBaseUrl() || "http://localhost:3000";
  return `${raw.replace(/\/$/, "")}/api/v1`;
}
