"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isTawkActive, parseTawkForm } from "@peanutsquare/plugin-tawk";
import { saveTawkSettings, TAWK_CACHE_TAG } from "@/lib/plugins/tawk-host";
import { revalidateTags } from "@/lib/revalidate";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

export async function saveTawkSettingsAction(formData: FormData) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "update")) redirect("/admin/tawk?error=forbidden");

  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") raw[k] = v;
  const settings = parseTawkForm(raw);

  // Turning the widget on with missing or malformed IDs would load nothing; say so instead of saving silently.
  const typedSomething = String(raw.propertyId ?? "").trim() || String(raw.widgetId ?? "").trim();
  if ((settings.enabled && !isTawkActive(settings)) || (typedSomething && (!settings.propertyId || !settings.widgetId))) {
    redirect("/admin/tawk?error=ids");
  }

  await saveTawkSettings(settings);
  revalidateTags([TAWK_CACHE_TAG]);
  revalidatePath("/admin/tawk");
  redirect("/admin/tawk?saved=1");
}
