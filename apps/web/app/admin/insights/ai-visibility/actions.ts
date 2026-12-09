"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { kickOffVisibilityRun, savePromptLines, saveVisibilitySettings } from "@/lib/plugins/ai-visibility-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

const SETTINGS_PATH = "/admin/insights/ai-visibility";

async function canUpdate(): Promise<boolean> {
  const ctx = await getUserPermissionContext();
  return !!ctx && contextHasPermission(ctx, "plugins", "update");
}

export async function saveVisibilitySettingsAction(formData: FormData): Promise<void> {
  if (!(await canUpdate())) redirect(`${SETTINGS_PATH}?error=forbidden`);
  await saveVisibilitySettings({
    brandName: formData.get("brandName"),
    brandAliases: formData.get("brandAliases"),
    brandDomain: formData.get("brandDomain"),
    competitors: formData.get("competitors"),
    country: formData.get("country"),
    maxPromptsPerRun: formData.get("maxPromptsPerRun"),
    engines: formData.getAll("engines").map(String),
  });
  const prompts = formData.get("prompts");
  if (typeof prompts === "string") await savePromptLines(prompts);
  revalidatePath("/admin/insights");
  redirect(`${SETTINGS_PATH}?saved=1`);
}

/** "Run now" button on the dashboard. Returns to the AI visibility tab with a status message. */
export async function runVisibilityNowAction(formData: FormData): Promise<void> {
  const back = String(formData.get("back") ?? "/admin/insights");
  const safeBack = back.startsWith("/admin/insights") ? back : "/admin/insights";
  const sep = safeBack.includes("?") ? "&" : "?";
  if (!(await canUpdate())) redirect(`${safeBack}${sep}tab=ai&run=forbidden`);
  const res = await kickOffVisibilityRun("manual");
  redirect(`${safeBack}${sep}tab=ai&run=${res.code}`);
}
