"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ensurePermissionCatalog, prisma, SUPER_ADMIN_SLUG } from "@repo/db";

import { requirePermission } from "@/lib/rbac";
import {
  parseIsActive,
  parsePermissionKeysFromForm,
  roleCreateSchema,
  roleUpdateSchema,
  userCreateSchema,
  userUpdateSchema,
} from "./rbac.schema";
import * as svc from "./rbac.service";

function revalidateAccess() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/roles");
  revalidatePath("/admin", "layout");
}

async function assertNotLastSuperAdmin(opts: {
  userId: string;
  nextRoleId: string;
  nextIsActive: boolean;
}) {
  const current = await prisma.user.findUnique({
    where: { id: opts.userId },
    select: {
      isActive: true,
      rbacRole: { select: { slug: true } },
    },
  });
  if (!current?.rbacRole || current.rbacRole.slug !== SUPER_ADMIN_SLUG) {
    return;
  }

  const nextRole = await prisma.rbacRole.findUnique({
    where: { id: opts.nextRoleId },
    select: { slug: true },
  });
  const stillSuperActive = opts.nextIsActive && nextRole?.slug === SUPER_ADMIN_SLUG;
  if (stillSuperActive) return;

  const others = await svc.countSuperAdmins(opts.userId);
  if (others < 1) {
    throw new Error("Cannot remove or deactivate the last Super Admin");
  }
}

export async function createUserAction(fd: FormData): Promise<void> {
  await requirePermission("users", "create");

  const parsed = userCreateSchema.safeParse({
    name: fd.get("name"),
    email: fd.get("email"),
    password: fd.get("password"),
    rbacRoleId: fd.get("rbacRoleId"),
    isActive: parseIsActive(fd),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid user data");
  }

  const role = await prisma.rbacRole.findUnique({ where: { id: parsed.data.rbacRoleId } });
  if (!role) throw new Error("Role not found");

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) throw new Error("That email is already in use");

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: "ADMIN",
      isActive: parsed.data.isActive,
      rbacRoleId: parsed.data.rbacRoleId,
      emailVerified: new Date(),
    },
  });

  revalidateAccess();
  redirect(`/admin/users/${user.id}`);
}

export async function updateUserAction(id: string, fd: FormData): Promise<void> {
  const session = await requirePermission("users", "update");

  const parsed = userUpdateSchema.safeParse({
    name: fd.get("name"),
    email: fd.get("email"),
    password: fd.get("password") ? String(fd.get("password")) : undefined,
    rbacRoleId: fd.get("rbacRoleId"),
    isActive: parseIsActive(fd),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid user data");
  }

  const existing = await svc.getUserById(id);
  if (!existing) throw new Error("User not found");

  await assertNotLastSuperAdmin({
    userId: id,
    nextRoleId: parsed.data.rbacRoleId,
    nextIsActive: parsed.data.isActive,
  });

  const emailTaken = await prisma.user.findFirst({
    where: { email: parsed.data.email, NOT: { id } },
    select: { id: true },
  });
  if (emailTaken) throw new Error("That email is already in use");

  const role = await prisma.rbacRole.findUnique({ where: { id: parsed.data.rbacRoleId } });
  if (!role) throw new Error("Role not found");

  const data: {
    name: string;
    email: string;
    isActive: boolean;
    rbacRoleId: string;
    passwordHash?: string;
  } = {
    name: parsed.data.name,
    email: parsed.data.email,
    isActive: parsed.data.isActive,
    rbacRoleId: parsed.data.rbacRoleId,
  };

  if (parsed.data.password) {
    data.passwordHash = await bcrypt.hash(parsed.data.password, 10);
  }

  await prisma.$transaction(async (tx) => {
    // Re-check last Super Admin inside the transaction to reduce race windows.
    const current = await tx.user.findUnique({
      where: { id },
      select: { rbacRole: { select: { slug: true } } },
    });
    if (current?.rbacRole?.slug === SUPER_ADMIN_SLUG) {
      const nextStillSuper =
        data.isActive &&
        (await tx.rbacRole.findUnique({ where: { id: data.rbacRoleId }, select: { slug: true } }))
          ?.slug === SUPER_ADMIN_SLUG;
      if (!nextStillSuper) {
        const others = await tx.user.count({
          where: {
            role: "ADMIN",
            isActive: true,
            id: { not: id },
            rbacRole: { slug: SUPER_ADMIN_SLUG },
          },
        });
        if (others < 1) {
          throw new Error("Cannot remove or deactivate the last Super Admin");
        }
      }
    }
    await tx.user.update({ where: { id }, data });
  });
  revalidateAccess();
  if (session.user.id === id) {
    revalidatePath("/admin/profile");
  }
}

export async function deleteUserAction(id: string): Promise<void> {
  const session = await requirePermission("users", "delete");
  if (session.user.id === id) {
    throw new Error("You cannot delete your own account");
  }

  const existing = await svc.getUserById(id);
  if (!existing) throw new Error("User not found");

  if (existing.rbacRole?.slug === SUPER_ADMIN_SLUG && existing.isActive) {
    const others = await svc.countSuperAdmins(id);
    if (others < 1) {
      throw new Error("Cannot delete the last Super Admin");
    }
  }

  await prisma.user.delete({ where: { id } });
  revalidateAccess();
  redirect("/admin/users");
}

export async function createRoleAction(fd: FormData): Promise<void> {
  await requirePermission("roles", "create");
  await ensurePermissionCatalog();

  const parsed = roleCreateSchema.safeParse({
    name: fd.get("name"),
    description: String(fd.get("description") ?? "").trim() || undefined,
    permissionKeys: parsePermissionKeysFromForm(fd),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid role data");
  }

  const baseSlug = svc.slugifyRoleName(parsed.data.name);
  const slug = await svc.ensureUniqueRoleSlug(baseSlug);

  const permissions = await prisma.permission.findMany({
    where: { key: { in: parsed.data.permissionKeys } },
    select: { id: true },
  });

  const role = await prisma.rbacRole.create({
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
      isSystem: false,
      permissions: {
        create: permissions.map((p) => ({ permissionId: p.id })),
      },
    },
  });

  revalidateAccess();
  redirect(`/admin/roles/${role.id}`);
}

export async function updateRoleAction(id: string, fd: FormData): Promise<void> {
  await requirePermission("roles", "update");
  await ensurePermissionCatalog();

  const existing = await svc.getRoleById(id);
  if (!existing) throw new Error("Role not found");
  if (existing.isSystem || existing.slug === SUPER_ADMIN_SLUG) {
    throw new Error("The Super Admin role cannot be edited");
  }

  const parsed = roleUpdateSchema.safeParse({
    name: fd.get("name"),
    description: String(fd.get("description") ?? "").trim() || undefined,
    permissionKeys: parsePermissionKeysFromForm(fd),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid role data");
  }

  const permissions = await prisma.permission.findMany({
    where: { key: { in: parsed.data.permissionKeys } },
    select: { id: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    await tx.rbacRole.update({
      where: { id },
      data: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      },
    });
    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: id, permissionId: p.id })),
      });
    }
  });

  revalidateAccess();
}

export async function deleteRoleAction(id: string): Promise<void> {
  await requirePermission("roles", "delete");

  const existing = await svc.getRoleById(id);
  if (!existing) throw new Error("Role not found");
  if (existing.isSystem || existing.slug === SUPER_ADMIN_SLUG) {
    throw new Error("The Super Admin role cannot be deleted");
  }
  if (existing._count.users > 0) {
    throw new Error("Reassign users before deleting this role");
  }

  await prisma.rbacRole.delete({ where: { id } });
  revalidateAccess();
  redirect("/admin/roles");
}
