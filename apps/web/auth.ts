import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@repo/db";

import { authConfig } from "@repo/auth";

import { sharedAuthConfig } from "./auth.config";

const nextAuth = NextAuth({
  adapter: PrismaAdapter(prisma as any),
  ...authConfig,
  trustHost: sharedAuthConfig.trustHost,
  session: sharedAuthConfig.session,
});

/** next-auth inferred types reference internal @auth/core paths; widen at the app boundary for portable builds */
export const handlers = nextAuth.handlers as {
  GET: (req: Request) => Promise<Response>;
  POST: (req: Request) => Promise<Response>;
};
export const signIn = nextAuth.signIn as (provider?: string, options?: Record<string, unknown>) => Promise<unknown>;
export const signOut = nextAuth.signOut as (options?: Record<string, unknown>) => Promise<unknown>;
export const auth = nextAuth.auth as typeof nextAuth.auth;
