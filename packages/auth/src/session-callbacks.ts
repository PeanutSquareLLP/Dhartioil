import type { NextAuthConfig } from "next-auth";

/** JWT/session callbacks safe for Edge middleware (no database). */
export const sessionCallbacks: NonNullable<NextAuthConfig["callbacks"]> = {
  jwt: async ({ token, user }) => {
    if (user) {
      token.sub = user.id;
      token.role = user.role;
    }
    return token;
  },
  session: async ({ session, token }) => {
    if (session.user && token.sub) {
      session.user.id = token.sub;
      session.user.role = (token.role as string) ?? "USER";
    }
    return session;
  },
};
