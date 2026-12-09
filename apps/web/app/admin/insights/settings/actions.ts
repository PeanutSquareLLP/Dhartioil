"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { saveInsightsSettings } from "@/lib/plugins/insights-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

export async function saveInsightsSettingsAction(formData: FormData) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "update")) {
    redirect("/admin/insights/settings?error=forbidden");
  }
  await saveInsightsSettings(Object.fromEntries(formData.entries()));
  revalidatePath("/admin/insights");
  redirect("/admin/insights/settings?saved=1");
}
