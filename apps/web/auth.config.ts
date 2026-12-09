import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

import { middlewareAuthConfig } from "@repo/auth/middleware";

const DAY = 60 * 60 * 24;
/** Staff sessions last one day, and refresh while the person is still using the admin. */
const SESSION_MAX_AGE = DAY;
/** Refresh the one-day session hourly while the person is still using the admin. */
const SESSION_UPDATE_AGE = 60 * 60;

/**
 * NextAuth options shared by `auth.ts` (Node, with Prisma adapter) and `middleware.ts` (Edge, no adapter).
 * Middleware must not import `@repo/db`; keep adapter only in `auth.ts`.
 */
export const sharedAuthConfig: NextAuthConfig = {
  ...middlewareAuthConfig,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
    updateAge: SESSION_UPDATE_AGE,
  },
  callbacks: {
    ...middlewareAuthConfig.callbacks,
    authorized: async ({ request, auth }) => {
      const { pathname } = request.nextUrl;
      if (!pathname.startsWith("/admin")) {
        return true;
      }
      if (!auth?.user) {
        const login = new URL("/login", request.nextUrl.origin);
        login.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(login);
      }
      if (auth.user.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/", request.nextUrl.origin));
      }
      return true;
    },
  },
};
