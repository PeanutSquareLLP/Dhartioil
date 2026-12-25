import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import createMiddleware from "next-intl/middleware";

import { sharedAuthConfig } from "./auth.config";
import { cmsEnabled, isCmsPagePath, isPublicApiPath } from "./lib/cms-enabled";
import { applySecurityHeaders, runSecurityGuard } from "./lib/security-guard";
import { routing } from "./i18n/routing";

const { auth } = NextAuth(sharedAuthConfig);
const intlMiddleware = createMiddleware(routing);

export default async function middleware(request: NextRequest) {
  // CMS off: no database reads, and admin, login, blog and CMS APIs do not exist.
  if (!cmsEnabled) return routePublicOnly(request);

  // 0. Security plugin: blocks, rate limits and headers. Off unless enabled in admin.
  const guard = await runSecurityGuard(request);
  if (guard.block) return guard.block;
  const res = await routeRequest(request);
  return applySecurityHeaders(res, guard.settings, request);
}

function routePublicOnly(request: NextRequest): Response {
  const { pathname } = request.nextUrl;

  // Only the CMS uses server actions, and an action can be posted to any page.
  if (request.headers.has("next-action")) return new NextResponse(null, { status: 404 });

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return isPublicApiPath(pathname)
      ? NextResponse.next()
      : NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (pathname.startsWith("/uploads/career-cvs")) return new NextResponse(null, { status: 404 });

  // Matches app/[locale]/[...rest], which renders the theme's 404 page with a 404 status.
  if (isCmsPagePath(pathname)) {
    return NextResponse.rewrite(new URL(`/${routing.defaultLocale}/closed/404`, request.url));
  }

  return intlMiddleware(request);
}

async function routeRequest(request: NextRequest): Promise<Response> {
  const { pathname } = request.nextUrl;

  // Career CVs used to live in public/. Never serve that tree, including legacy files.
  if (pathname === "/uploads/career-cvs" || pathname.startsWith("/uploads/career-cvs/")) {
    return new NextResponse(null, { status: 404, headers: { "X-Content-Type-Options": "nosniff" } });
  }

  // API routes only pass through the security guard above.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // 1. If it's an admin path, route through next-auth and forward pathname for layout RBAC
  if (pathname.startsWith("/admin")) {
    const authResult = await (
      auth as unknown as (req: NextRequest) => Promise<NextResponse | Response | undefined>
    )(request);

    if (authResult) {
      const status = "status" in authResult ? authResult.status : 200;
      // Redirects / errors from NextAuth authorized callback
      if (status >= 300) {
        // Rebuild so we can add the noindex header (NextAuth responses may be immutable).
        const headers = new Headers(authResult.headers);
        headers.set("X-Robots-Tag", "noindex, nofollow");
        return new NextResponse(null, { status, headers });
      }
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", pathname);
    const res = NextResponse.next({
      request: { headers: requestHeaders },
    });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  // 2. Otherwise, route through next-intl for translation
  return intlMiddleware(request);
}

export const config = {
  // Node.js runtime so the security guard can read settings and the GeoIP database.
  runtime: "nodejs",
  matcher: [
    // API routes (security guard only)
    "/api/:path*",

    // Legacy public CV paths include a file extension, which the catch-all skips.
    "/uploads/career-cvs/:path*",

    // NextAuth paths
    "/admin/:path*",

    // Root & localized paths
    "/",
    "/en/:path*",

    // Catch-all excluding internal files, APIs, and statics
    "/((?!api|admin|_next|_vercel|.*\\..*).*)",
  ],
};
