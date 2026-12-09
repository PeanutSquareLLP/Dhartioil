import { headers } from "next/headers";

const FALLBACK_PATH = "/admin";

/** Origin of the incoming request, used to keep same-site absolute return URLs. */
export async function getRequestOrigin(): Promise<string> {
  const headerList = await headers();
  const host = firstHeaderValue(headerList.get("x-forwarded-host") ?? headerList.get("host"));
  if (!host) return "";
  const proto = firstHeaderValue(headerList.get("x-forwarded-proto")) || "https";
  return `${proto}://${host}`;
}

/**
 * Accepts in-app paths and absolute URLs on this host.
 * Anything else becomes `/admin`, which is where login already sends people.
 */
export function safeCallbackUrl(raw: string | null | undefined, requestOrigin: string): string {
  const value = raw?.trim() ?? "";
  if (!value) return FALLBACK_PATH;

  if (value.startsWith("/") && !value.startsWith("//") && !hasUnsafePathChars(value)) {
    return value;
  }

  if (!requestOrigin) return FALLBACK_PATH;

  try {
    const target = new URL(value);
    const origin = new URL(requestOrigin);
    if (target.origin !== origin.origin) return FALLBACK_PATH;
    return `${target.pathname}${target.search}${target.hash}` || FALLBACK_PATH;
  } catch {
    return FALLBACK_PATH;
  }
}

function firstHeaderValue(value: string | null): string {
  return value?.split(",")[0]?.trim() ?? "";
}

function hasUnsafePathChars(value: string): boolean {
  return value.includes("\\") || value.includes("\n") || value.includes("\r") || value.includes("\0");
}
