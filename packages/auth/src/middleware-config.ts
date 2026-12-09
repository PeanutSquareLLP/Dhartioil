import type { NextAuthConfig } from "next-auth";

import { sessionCallbacks } from "./session-callbacks";

/** Edge-safe NextAuth config for middleware (no Prisma, no credential providers). */
export const middlewareAuthConfig = {
  providers: [],
  pages: {
    signIn: "/login",
  },
  callbacks: sessionCallbacks,
} satisfies NextAuthConfig;
