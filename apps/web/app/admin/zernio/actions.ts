"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseZernioForm } from "@peanutsquare/plugin-zernio/server";
import { clearZernioApiKey, saveZernioApiKey, saveZernioSettings } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

export async function saveZernioSettingsAction(formData: FormData) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "update")) redirect("/admin/zernio?error=forbidden");

  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && k !== "apiKey") raw[k] = v;
  await saveZernioSettings(parseZernioForm(raw));

  const key = String(formData.get("apiKey") ?? "").trim();
  if (formData.get("clearApiKey") === "on") await clearZernioApiKey();
  else if (key) {
    if (key.length < 10 || key.length > 512 || /\s/.test(key)) redirect("/admin/zernio?error=key");
    await saveZernioApiKey(key);
  }
  revalidatePath("/admin/zernio");
  revalidatePath("/admin/accounts");
  redirect("/admin/zernio?saved=1");
}
