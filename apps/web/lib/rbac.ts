import {
  moduleForAdminPath,
  permissionKey,
  repairRbacAssignments,
  SUPER_ADMIN_SLUG,
  type RbacActionKey,
  type RbacModuleKey,
} from "@repo/db";
import { prisma } from "@repo/db";

import { auth } from "@/auth";

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export type StaffSession = {
  user: {
    id: string;
    email?: string | null;
    name?: string | null;
    role: string;
  };
};

export type UserPermissionContext = {
  session: StaffSession;
  isSuperAdmin: boolean;
  permissionKeys: Set<string>;
  rbacRoleId: string | null;
  rbacRoleSlug: string | null;
  rbacRoleName: string | null;
};

async function loadPermissionContext(userId: string): Promise<Omit<UserPermissionContext, "session"> | null> {
  const selectUser = {
    isActive: true,
    role: true,
    rbacRoleId: true,
    rbacRole: {
      select: {
        id: true,
        slug: true,
        name: true,
        isSystem: true,
        permissions: {
          select: { permission: { select: { key: true } } },
        },
      },
    },
  } as const;

  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: selectUser,
  });

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  // Existing production admins may predate RBAC — attach Super Admin without deleting anyone.
  if (user.isActive !== false && !user.rbacRole) {
    await repairRbacAssignments();
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: selectUser,
    });
  }

  if (!user || !user.isActive || !user.rbacRole) {
    return null;
  }

  const isSuperAdmin = user.rbacRole.slug === SUPER_ADMIN_SLUG;
  const permissionKeys = new Set(user.rbacRole.permissions.map((p) => p.permission.key));

  return {
    isSuperAdmin,
    permissionKeys,
    rbacRoleId: user.rbacRole.id,
    rbacRoleSlug: user.rbacRole.slug,
    rbacRoleName: user.rbacRole.name,
  };
}

/** Resolve live permissions for the signed-in staff user (DB read each call). */
export async function getUserPermissionContext(): Promise<UserPermissionContext | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return null;
  }

  const ctx = await loadPermissionContext(session.user.id);
  if (!ctx) return null;

  return {
    session: {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
      },
    },
    ...ctx,
  };
}

export function contextHasPermission(
  ctx: Pick<UserPermissionContext, "isSuperAdmin" | "permissionKeys">,
  module: RbacModuleKey | string,
  action: RbacActionKey | string,
): boolean {
  if (ctx.isSuperAdmin) return true;
  return ctx.permissionKeys.has(permissionKey(module, action));
}

export function contextHasAnyPermission(
  ctx: Pick<UserPermissionContext, "isSuperAdmin" | "permissionKeys">,
  checks: Array<{ module: RbacModuleKey | string; action: RbacActionKey | string }>,
): boolean {
  if (ctx.isSuperAdmin) return true;
  return checks.some((c) => ctx.permissionKeys.has(permissionKey(c.module, c.action)));
}

export async function requirePermission(
  module: RbacModuleKey | string,
  action: RbacActionKey | string,
): Promise<StaffSession> {
  const ctx = await getUserPermissionContext();
  if (!ctx) {
    throw new Error("Unauthorized");
  }
  if (!contextHasPermission(ctx, module, action)) {
    throw new ForbiddenError(`Missing permission ${permissionKey(module, action)}`);
  }
  return ctx.session;
}

export async function requireAnyPermission(
  checks: Array<{ module: RbacModuleKey | string; action: RbacActionKey | string }>,
): Promise<StaffSession> {
  const ctx = await getUserPermissionContext();
  if (!ctx) {
    throw new Error("Unauthorized");
  }
  if (!contextHasAnyPermission(ctx, checks)) {
    throw new ForbiddenError("Missing required permission");
  }
  return ctx.session;
}

/** Media library: media.* or any content-module create/update (editors upload from those screens). */
const MEDIA_UPLOAD_ALT_MODULES: RbacModuleKey[] = [
  "posts",
  "knowledge",
  "knowledge_apps",
  "knowledge_sections",
  "testimonials",
  "job_posts",
  "services",
  "case_studies",
  "pages",
  "site_identity",
];

export async function requireMediaAccess(action: RbacActionKey): Promise<StaffSession> {
  const checks: Array<{ module: string; action: string }> = [{ module: "media", action }];
  if (action === "view" || action === "create" || action === "update") {
    for (const mod of MEDIA_UPLOAD_ALT_MODULES) {
      checks.push({ module: mod, action: "create" });
      checks.push({ module: mod, action: "update" });
    }
  }
  return requireAnyPermission(checks);
}

export function canViewAdminPath(
  ctx: Pick<UserPermissionContext, "isSuperAdmin" | "permissionKeys">,
  pathname: string,
): boolean {
  if (ctx.isSuperAdmin) {
    return true;
  }
  const path = pathname.split("?")[0] ?? pathname;
  if (
    path === "/admin" ||
    path === "/admin/" ||
    path === "/admin/profile" ||
    path.startsWith("/admin/profile/")
  ) {
    return true;
  }
  const mod = moduleForAdminPath(path);
  if (!mod) {
    // Unknown admin paths: deny by default so new routes must be mapped.
    return false;
  }
  return contextHasPermission(ctx, mod, "view");
}

export { moduleForAdminPath, permissionKey, SUPER_ADMIN_SLUG };
export type { RbacActionKey, RbacModuleKey };
