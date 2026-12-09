"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@repo/db";

import { requireAdmin } from "@/lib/require-admin";

import { changePasswordSchema, updateProfileSchema } from "./admin-profile.schema";

function revalidateAdminProfile() {
  revalidatePath("/admin/profile");
  revalidatePath("/admin", "layout");
}

export async function updateProfileAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = updateProfileSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid profile data");
  }

  const { name, email } = parsed.data;
  const userId = session.user.id;

  const existing = await prisma.user.findFirst({
    where: { email, NOT: { id: userId } },
    select: { id: true },
  });
  if (existing) {
    throw new Error("That email is already in use");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { name, email },
  });

  revalidateAdminProfile();
}

export async function changePasswordAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid password data");
  }

  const { currentPassword, newPassword } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user?.passwordHash) {
    throw new Error("Password login is not set up for this account");
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new Error("Current password is incorrect");
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: session.user.id },
    data: { passwordHash },
  });

  revalidateAdminProfile();
}
