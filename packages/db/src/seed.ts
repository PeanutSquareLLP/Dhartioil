import bcrypt from "bcryptjs";
import { PublishStatus, RbacAction, Role } from "./generated/prisma-client";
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

/** Mirrors apps/web careers seed openings (slug = legacy public job id). */
const CAREER_JOB_SEEDS = [
  {
    slug: "sr-odoo-dev",
    title: "Senior Odoo Developer",
    department: "Development",
    location: "Remote (India)",
    type: "Full-Time",
    experience: "4+ Years",
    description:
      "We are looking for a Senior Odoo Developer to lead customization, migration, and modular development of Odoo ERP systems.",
    requirements: [
      "Extensive experience with Odoo customization (modules, models, views, workflows)",
      "Strong proficiency in Python, PostgreSQL, and JavaScript",
      "Experience with Odoo database migration and external APIs",
      "Leadership skills to mentor junior developers and conduct code reviews",
    ],
    sortOrder: 0,
  },
  {
    slug: "qa-auto-eng",
    title: "QA Automation Engineer",
    department: "Quality Assurance",
    location: "Remote (India)",
    type: "Full-Time",
    experience: "3+ Years",
    description:
      "Join us to architect and run comprehensive test suites for Odoo applications and custom business software integrations.",
    requirements: [
      "Strong experience in test automation frameworks (Selenium, Playwright, or Cypress)",
      "Good understanding of ERP workflows and business processes",
      "Proficient in writing clear, concise test plans and bug reports",
      "Knowledge of continuous integration (CI) pipelines is a plus",
    ],
    sortOrder: 1,
  },
  {
    slug: "uiux-designer",
    title: "UI/UX Designer",
    department: "Design",
    location: "Remote",
    type: "Full-Time",
    experience: "2+ Years",
    description:
      "We want a visual designer to design premium, user-focused web applications, admin dashboards, and landing pages.",
    requirements: [
      "Expert knowledge of Figma, typography, color theory, and responsive layouts",
      "Ability to create high-fidelity wireframes, interactive prototypes, and custom SVG assets",
      "Basic understanding of frontend frameworks (React/Next.js) is a plus",
      "Strong portfolio showcasing human-centered product designs",
    ],
    sortOrder: 2,
  },
  {
    slug: "odoo-consultant",
    title: "Odoo Functional Consultant",
    department: "Consulting",
    location: "Remote",
    type: "Full-Time",
    experience: "3+ Years",
    description:
      "Translate business requirements into efficient Odoo modules and guide global enterprise teams through system implementation.",
    requirements: [
      "Excellent understanding of Odoo modules (Accounting, Sales, Inventory, Purchase, CRM)",
      "Superb communication and client-handling capabilities",
      "Experience training end-users and preparing functional design documents",
      "Analytical mindset to map complex business processes into ERP workflows",
    ],
    sortOrder: 3,
  },
  {
    slug: "frontend-dev",
    title: "Frontend Developer (React/Next.js)",
    department: "Development",
    location: "Remote",
    type: "Full-Time",
    experience: "3+ Years",
    description:
      "Build rapid, pixel-perfect, interactive web applications using Next.js, Framer Motion, and modern CSS strategies.",
    requirements: [
      "Excellent JS/TS skills and deep knowledge of React and Next.js (App Router)",
      "Proficient with CSS animations, responsive layouts, and performance optimization",
      "Experience working with REST and GraphQL API integrations",
      "High attention to detail regarding visual aesthetics and smooth UX interactions",
    ],
    sortOrder: 4,
  },
] as const;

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

  for (const job of CAREER_JOB_SEEDS) {
    await prisma.jobPost.upsert({
      where: { slug: job.slug },
      create: {
        slug: job.slug,
        title: job.title,
        department: job.department,
        location: job.location,
        type: job.type,
        experience: job.experience,
        description: job.description,
        requirements: [...job.requirements],
        status: PublishStatus.PUBLISHED,
        sortOrder: job.sortOrder,
      },
      update: {},
    });
  }

  console.info(`Seeded admin user: ${email} (Super Admin)`);
  console.info(`Seeded RBAC roles: ${SUPER_ADMIN_SLUG}, ${EDITOR_SLUG}, ${AUTHOR_SLUG}`);
  console.info(`Seeded ${CAREER_JOB_SEEDS.length} job posts`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
