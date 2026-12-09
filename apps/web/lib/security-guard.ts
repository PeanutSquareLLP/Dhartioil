import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { evaluateRequest, securityHeaders, type SecuritySettings } from "@peanutsquare/plugin-security/server";

import { extractClientIp } from "@/lib/forms/spam-guard";
import { getSecuritySettingsCached, lookupCountryCode, recordBlockedRequest } from "@/lib/plugins/security-host";

/**
 * Runs first in middleware. Returns a block response, or null to continue.
 * Any internal error fails open so a bug here can never take the site down.
 */
export async function runSecurityGuard(request: NextRequest): Promise<{ block: NextResponse | null; settings: SecuritySettings | null }> {
  try {
    const settings = await getSecuritySettingsCached();
    if (!settings.enabled) return { block: null, settings };

    const ip = extractClientIp(request.headers);
    const needsCountry = settings.countryMode !== "off" && settings.countries.length > 0;
    const country = needsCountry ? lookupCountryCode(ip) : null;
    const path = request.nextUrl.pathname;
    const userAgent = request.headers.get("user-agent") ?? "";
    const decision = evaluateRequest({ ip, path, method: request.method, userAgent, country }, settings);
    if (decision.action === "allow") return { block: null, settings };

    recordBlockedRequest(
      {
        at: new Date().toISOString(),
        ip: ip ?? "unknown",
        country: country ?? (needsCountry ? null : lookupCountryCode(ip)),
        method: request.method,
        path: path.slice(0, 300),
        reason: decision.reason,
        detail: decision.detail,
        enforced: decision.action === "block",
        userAgent: userAgent.slice(0, 200),
      },
      settings.logRetention,
    );
    if (decision.action === "log") return { block: null, settings };

    const status = decision.reason === "rate_limit" ? 429 : 403;
    const res = path.startsWith("/api/")
      ? NextResponse.json({ error: status === 429 ? "Too many requests" : "Forbidden" }, { status })
      : new NextResponse(status === 429 ? "Too many requests. Please try again shortly." : "Access denied.", {
          status,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
    if (decision.retryAfter) res.headers.set("Retry-After", String(decision.retryAfter));
    res.headers.set("Cache-Control", "no-store");
    return { block: res, settings };
  } catch (err) {
    console.error("[security] guard error, allowing request", err);
    return { block: null, settings: null };
  }
}

export function applySecurityHeaders(res: Response, settings: SecuritySettings | null, request: NextRequest): Response {
  if (!settings?.enabled) return res;
  try {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
    for (const [k, v] of Object.entries(securityHeaders(settings, proto === "https"))) res.headers.set(k, v);
    if (settings.headers.hidePoweredBy) res.headers.delete("x-powered-by");
  } catch {
    // Some responses have immutable headers; leave them as they are.
  }
  return res;
}
