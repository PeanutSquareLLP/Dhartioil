/**
 * Ensures RBAC roles/permissions exist and attaches every ADMIN user
 * without a role to Super Admin. Never deletes users.
 *
 * From packages/db:
 *   npm run db:repair-rbac
 */
const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

const pkgDir = path.join(__dirname, "..");
const repoRoot = path.resolve(pkgDir, "..", "..");
for (const name of [".env", ".env.local"]) {
  const file = path.join(repoRoot, name);
  if (fs.existsSync(file)) {
    dotenv.config({ path: file, override: name === ".env.local" });
  }
}

const { PrismaClient } = require("../src/generated/prisma-client");

const ACTIONS = ["view", "create", "update", "delete"];
const MODULES = [
  "posts",
  "knowledge",
  "knowledge_apps",
  "knowledge_sections",
  "blog_runners",
  "testimonials",
  "job_posts",
  "services",
  "case_studies",
  "pages",
  "media",
  "categories",
  "tags",
  "clients",
  "menus",
  "smm",
  "social_accounts",
  "social_calendar",
  "social_approvals",
  "form_submissions",
  "api_keys",
  "site_identity",
  "smtp",
  "home_popup",
  "recaptcha",
  "plugins",
  "users",
  "roles",
];

function allKeys() {
  const keys = [];
  for (const mod of MODULES) {
    for (const action of ACTIONS) keys.push(`${mod}.${action}`);
  }
  return keys;
}

const CONTENT_KEYS = (() => {
  const content = [
    "posts",
    "knowledge",
    "knowledge_apps",
    "knowledge_sections",
    "blog_runners",
    "testimonials",
    "job_posts",
    "services",
    "case_studies",
    "pages",
    "media",
    "categories",
    "tags",
    "clients",
    "menus",
    "smm",
    "social_accounts",
    "social_calendar",
    "form_submissions",
  ];
  const keys = [];
  for (const mod of content) {
    for (const action of ACTIONS) keys.push(`${mod}.${action}`);
  }
  return keys;
})();

const AUTHOR_KEYS = [
  "posts.view",
  "posts.create",
  "posts.update",
  "media.view",
  "media.create",
  "categories.view",
  "tags.view",
];

async function syncRolePermissions(prisma, roleId, permissionKeys) {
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

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const mod of MODULES) {
      for (const action of ACTIONS) {
        const key = `${mod}.${action}`;
        await prisma.permission.upsert({
          where: { key },
          create: { key, module: mod, action, label: `${mod} ${action}` },
          update: { module: mod, action, label: `${mod} ${action}` },
        });
      }
    }

    const superAdmin = await prisma.rbacRole.upsert({
      where: { slug: "super-admin" },
      create: {
        name: "Super Admin",
        slug: "super-admin",
        description: "Full access to every CMS module.",
        isSystem: true,
      },
      update: { name: "Super Admin", isSystem: true },
    });

    const editor = await prisma.rbacRole.upsert({
      where: { slug: "editor" },
      create: {
        name: "Editor",
        slug: "editor",
        description: "Content and marketing CRUD.",
        isSystem: false,
      },
      update: {},
    });

    const author = await prisma.rbacRole.upsert({
      where: { slug: "author" },
      create: {
        name: "Author",
        slug: "author",
        description: "Posts and media.",
        isSystem: false,
      },
      update: {},
    });

    await syncRolePermissions(prisma, superAdmin.id, allKeys());
    await syncRolePermissions(prisma, editor.id, CONTENT_KEYS);
    await syncRolePermissions(prisma, author.id, AUTHOR_KEYS);

    const before = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: {
        email: true,
        isActive: true,
        rbacRoleId: true,
        rbacRole: { select: { slug: true } },
      },
    });

    const attached = await prisma.user.updateMany({
      where: { role: "ADMIN", rbacRoleId: null },
      data: { rbacRoleId: superAdmin.id, isActive: true },
    });

    const after = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: {
        email: true,
        isActive: true,
        rbacRole: { select: { slug: true, name: true } },
      },
    });

    console.log("Before:", JSON.stringify(before, null, 2));
    console.log(`Attached Super Admin to ${attached.count} ADMIN user(s) missing a role.`);
    console.log("After:", JSON.stringify(after, null, 2));
    console.log("Done. Sign out and sign back in if Access denied persists.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
