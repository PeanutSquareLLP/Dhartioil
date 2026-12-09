"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isValidIpOrCidr, parseSecurityForm } from "@peanutsquare/plugin-security/server";

import { clearBlockLog, saveSecuritySettings } from "@/lib/plugins/security-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

async function requireUpdate() {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "update")) {
    redirect("/admin/security?error=forbidden");
  }
}

export async function saveSecuritySettingsAction(formData: FormData) {
  await requireUpdate();
  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") raw[k] = v;
  const settings = parseSecurityForm(raw);

  const bad = [...settings.allowIps, ...settings.blockIps].filter((e) => !isValidIpOrCidr(e));
  if (bad.length) {
    redirect(`/admin/security?error=ip&bad=${encodeURIComponent(bad.slice(0, 5).join(", "))}`);
  }
  await saveSecuritySettings(settings);
  revalidatePath("/admin/security");
  redirect("/admin/security?saved=1");
}

export async function clearSecurityLogAction() {
  await requireUpdate();
  await clearBlockLog();
  revalidatePath("/admin/security");
  redirect("/admin/security?cleared=1");
}
