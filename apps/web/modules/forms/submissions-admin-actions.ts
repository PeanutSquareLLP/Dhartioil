"use server";

import { FormSubmissionStatus } from "@repo/db";
import { revalidatePath } from "next/cache";

import { prisma } from "@repo/db";

import { requirePermission } from "@/lib/rbac";

export async function setSubmissionStatusAction(id: string, status: FormSubmissionStatus): Promise<void> {
  await requirePermission("form_submissions", "update");
  await prisma.formSubmission.update({
    where: { id },
    data: { status },
  });
  revalidatePath("/admin/form-submissions");
  revalidatePath(`/admin/form-submissions/${id}`);
}

export async function deleteSubmissionAction(id: string): Promise<void> {
  await requirePermission("form_submissions", "delete");
  await prisma.formSubmission.delete({ where: { id } });
  revalidatePath("/admin/form-submissions");
}

const BULK_DELETE_MAX = 100;

export async function deleteSubmissionsBulkAction(ids: string[]): Promise<{ deleted: number }> {
  await requirePermission("form_submissions", "delete");

  const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    throw new Error("No submissions selected");
  }
  if (uniqueIds.length > BULK_DELETE_MAX) {
    throw new Error(`You can delete at most ${BULK_DELETE_MAX} submissions at once`);
  }

  const result = await prisma.formSubmission.deleteMany({
    where: { id: { in: uniqueIds } },
  });

  revalidatePath("/admin/form-submissions");

  return { deleted: result.count };
}
