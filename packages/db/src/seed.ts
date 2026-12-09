import bcrypt from "bcryptjs";
import { RbacAction, Role } from "./generated/prisma-client";
import { prisma } from "./index";
import {
  allPermissionKeys,
  AUTHOR_PERMISSION_KEYS,
  AUTHOR_SLUG,
  EDITOR_PERMISSION_KEYS,
  EDITOR_SLUG,
  permissionKey,
  RBAC_ACTIONS,
  RBAC_MODULES,
  SUPER_ADMIN_SLUG,
} from "./rbac-catalog";

async function seedPermissions() {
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
    select: { id: true, key: true },
  });
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  if (permissions.length === 0) return;
  await prisma.rolePermission.createMany({
    data: permissions.map((p) => ({ roleId, permissionId: p.id })),
  });
}

async function seedRbacRoles() {
  await seedPermissions();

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
      description: "Full access to every CMS module. Cannot be edited or deleted.",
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
    update: {
      name: "Editor",
      description: "Full CRUD on content and marketing modules. No Settings or Access management.",
    },
  });

  const author = await prisma.rbacRole.upsert({
    where: { slug: AUTHOR_SLUG },
    create: {
      name: "Author",
      slug: AUTHOR_SLUG,
      description: "Create and edit posts; view categories and tags; upload media.",
      isSystem: false,
    },
    update: {
      name: "Author",
      description: "Create and edit posts; view categories and tags; upload media.",
    },
  });

  await syncRolePermissions(superAdmin.id, allPermissionKeys());
  await syncRolePermissions(editor.id, EDITOR_PERMISSION_KEYS);
  await syncRolePermissions(author.id, AUTHOR_PERMISSION_KEYS);

  return superAdmin;
}

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@dhartiindustries.local";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "changeme";
  const passwordHash = await bcrypt.hash(password, 10);

  const superAdmin = await seedRbacRoles();

  await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: "Admin",
      role: Role.ADMIN,
      isActive: true,
      rbacRoleId: superAdmin.id,
      passwordHash,
      emailVerified: new Date(),
    },
    update: {
      role: Role.ADMIN,
      isActive: true,
      rbacRoleId: superAdmin.id,
    },
  });

  // Attach any other existing ADMIN users that lack an RBAC role.
  await prisma.user.updateMany({
    where: { role: Role.ADMIN, rbacRoleId: null },
    data: { rbacRoleId: superAdmin.id, isActive: true },
  });

  await prisma.category.upsert({
    where: { slug: "general" },
    create: { name: "General", slug: "general" },
    update: {},
  });

  console.info(`Seeded admin user: ${email} (Super Admin)`);
  console.info(`Seeded RBAC roles: ${SUPER_ADMIN_SLUG}, ${EDITOR_SLUG}, ${AUTHOR_SLUG}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
