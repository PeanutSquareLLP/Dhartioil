import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@repo/db";

import {
  clearLoginFailures,
  extractLoginClientIp,
  isLoginBlocked,
  recordLoginFailure,
} from "./login-throttle";
import { sessionCallbacks } from "./session-callbacks";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/** Full NextAuth config for Node handlers (login + Prisma). */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials, request) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email;
        const clientIp = extractLoginClientIp(request?.headers);
        if (isLoginBlocked(email, clientIp)) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user?.passwordHash || user.isActive === false) {
          recordLoginFailure(email, clientIp);
          return null;
        }

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) {
          recordLoginFailure(email, clientIp);
          return null;
        }

        clearLoginFailures(email);
        return {
          id: user.id,
          email: user.email,
          name: user.name ?? undefined,
          image: user.image ?? undefined,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: sessionCallbacks,
} satisfies NextAuthConfig;
