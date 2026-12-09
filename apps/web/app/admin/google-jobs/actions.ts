"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decodeServiceAccountText, parseGoogleJobsForm, parseServiceAccount } from "@peanutsquare/plugin-google-jobs/server";
import {
  clearServiceAccountJson,
  saveGoogleJobsSettings,
  saveServiceAccountJson,
} from "@/lib/plugins/google-jobs-host";
import { revalidateTags } from "@/lib/revalidate";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

export async function saveGoogleJobsSettingsAction(formData: FormData) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "update")) redirect("/admin/google-jobs?error=forbidden");

  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && k !== "serviceAccountJson") raw[k] = v;
  await saveGoogleJobsSettings(parseGoogleJobsForm(raw));

  const json = String(formData.get("serviceAccountJson") ?? "").trim();
  if (formData.get("clearServiceAccount") === "on") await clearServiceAccountJson();
  else if (json) {
    if (json.length > 10_000 || !parseServiceAccount(json)) redirect("/admin/google-jobs?error=key");
    // Raw or base64 JSON is accepted; store the decoded JSON.
    await saveServiceAccountJson(decodeServiceAccountText(json) ?? json);
  }
  revalidateTags(["job-posts"]);
  revalidatePath("/admin/google-jobs");
  revalidatePath("/sitemap.xml");
  redirect("/admin/google-jobs?saved=1");
}
