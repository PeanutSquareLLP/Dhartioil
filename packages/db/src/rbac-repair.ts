import {
  allPermissionKeys,
  permissionKey,
  RBAC_ACTIONS,
  RBAC_MODULES,
  SUPER_ADMIN_SLUG,
  EDITOR_SLUG,
  AUTHOR_SLUG,
  EDITOR_PERMISSION_KEYS,
  AUTHOR_PERMISSION_KEYS,
} from "./rbac-catalog";
import { prisma } from "./index";
import { RbacAction, Role } from "./generated/prisma-client";

export async function ensurePermissionCatalog() {
  for (const mod of RBAC_MODULES) {
    for (const action of RBAC_ACTIONS) {
      const key = permissionKey(mod.key, action);
      await prisma.permission.upsert({
        where: { key },
        create: {
          key,
          module: mod.key,
          action: action as RbacAction,
          label: `${mod.label} ${action}`,
        },
        update: {
          module: mod.key,
          action: action as RbacAction,
          label: `${mod.label} ${action}`,
        },
      });
    }
  }
}

async function syncRolePermissions(roleId: string, permissionKeys: string[]) {
  const permissions = await prisma.permission.findMany({
    where: { key: { in: permissionKeys } },
    select: { id: true },
  });
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  if (permissions.length === 0) return;
  await prisma.rolePermission.createMany({
    data: permissions.map((p) => ({ roleId, permissionId: p.id })),
  });
}

/**
 * Ensures RBAC roles/permissions exist and attaches every CMS ADMIN
 * without a role to Super Admin. Never deletes users.
 */
export async function repairRbacAssignments(): Promise<{
  superAdminRoleId: string;
  attachedUserCount: number;
}> {
  await ensurePermissionCatalog();

  const superAdmin = await prisma.rbacRole.upsert({
    where: { slug: SUPER_ADMIN_SLUG },
    create: {
      name: "Super Admin",
      slug: SUPER_ADMIN_SLUG,
      description: "Full access to every CMS module. Cannot be edited or deleted.",
      isSystem: true,
    },
    update: {
      name: "Super Admin",
      isSystem: true,
    },
  });

  const editor = await prisma.rbacRole.upsert({
    where: { slug: EDITOR_SLUG },
    create: {
      name: "Editor",
      slug: EDITOR_SLUG,
      description: "Full CRUD on content and marketing modules. No Settings or Access management.",
      isSystem: false,
    },
    update: {},
  });

  const author = await prisma.rbacRole.upsert({
    where: { slug: AUTHOR_SLUG },
    create: {
      name: "Author",
      slug: AUTHOR_SLUG,
      description: "Create and edit posts; view categories and tags; upload media.",
      isSystem: false,
    },
    update: {},
  });

  await syncRolePermissions(superAdmin.id, allPermissionKeys());
  await syncRolePermissions(editor.id, EDITOR_PERMISSION_KEYS);
  await syncRolePermissions(author.id, AUTHOR_PERMISSION_KEYS);

  const result = await prisma.user.updateMany({
    where: {
      role: Role.ADMIN,
      rbacRoleId: null,
    },
    data: {
      rbacRoleId: superAdmin.id,
      isActive: true,
    },
  });

  return {
    superAdminRoleId: superAdmin.id,
    attachedUserCount: result.count,
  };
}
