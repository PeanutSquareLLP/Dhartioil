import { PrismaClient } from "./generated/prisma-client";

export type { PrismaClient } from "./generated/prisma-client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type { Prisma } from "./generated/prisma-client";
export type {
  Post,
  Category,
  User,
  Service,
  CaseStudy,
  Page,
  Testimonial,
  Client,
  JobPost,
  Menu,
  ApiKey,
  ApiRequestLog,
  KnowledgeApp,
  KnowledgeSection,
  KnowledgeArticle,
  RbacRole,
  Permission,
  RolePermission,
} from "./generated/prisma-client";
export * from "./media-sql";
export * from "./rbac-catalog";
export { ensurePermissionCatalog, repairRbacAssignments } from "./rbac-repair";
export {
  PostRevisionKind,
  PublishStatus,
  Role,
  RbacAction,
  SmtpEncryption,
  FormSubmissionStatus,
  RecaptchaVersion,
} from "./generated/prisma-client";
export type { SmmSetting } from "./generated/prisma-client";
