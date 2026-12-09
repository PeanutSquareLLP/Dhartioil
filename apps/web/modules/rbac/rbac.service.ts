import { prisma, SUPER_ADMIN_SLUG } from "@repo/db";

export async function listUsers() {
  return prisma.user.findMany({
    where: { role: "ADMIN" },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      createdAt: true,
      rbacRole: { select: { id: true, name: true, slug: true, isSystem: true } },
    },
  });
}

export async function getUserById(id: string) {
  return prisma.user.findFirst({
    where: { id, role: "ADMIN" },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      rbacRoleId: true,
      rbacRole: { select: { id: true, name: true, slug: true, isSystem: true } },
    },
  });
}

export async function listRoles() {
  return prisma.rbacRole.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isSystem: true,
      createdAt: true,
      _count: { select: { users: true, permissions: true } },
    },
  });
}

export async function getRoleById(id: string) {
  return prisma.rbacRole.findUnique({
    where: { id },
    include: {
      permissions: { select: { permission: { select: { key: true } } } },
      _count: { select: { users: true } },
    },
  });
}

export async function listAllPermissions() {
  return prisma.permission.findMany({
    orderBy: [{ module: "asc" }, { action: "asc" }],
    select: { id: true, key: true, module: true, action: true, label: true },
  });
}

export async function listRoleOptions() {
  return prisma.rbacRole.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true },
  });
}

export async function countSuperAdmins(excludeUserId?: string) {
  return prisma.user.count({
    where: {
      role: "ADMIN",
      isActive: true,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      rbacRole: { slug: SUPER_ADMIN_SLUG },
    },
  });
}

export async function isSuperAdminRole(roleId: string | null | undefined) {
  if (!roleId) return false;
  const role = await prisma.rbacRole.findUnique({
    where: { id: roleId },
    select: { slug: true, isSystem: true },
  });
  return Boolean(role && (role.slug === SUPER_ADMIN_SLUG || role.isSystem));
}

export function slugifyRoleName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "role";
}

export async function ensureUniqueRoleSlug(base: string, excludeId?: string): Promise<string> {
  let slug = base;
  let i = 2;
  for (;;) {
    const existing = await prisma.rbacRole.findUnique({ where: { slug }, select: { id: true } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}
