"use server";

import { revalidatePath } from "next/cache";
import { revalidateTags } from "@/lib/revalidate";
import { requirePermission } from "@/lib/rbac";
import { siteIdentityFormSchema } from "@/lib/site-identity/schema";
import { SITE_IDENTITY_TAG, upsertSiteIdentity } from "@/lib/site-identity/settings";

export type SaveSiteIdentityResult =
  | { ok: true }
  | { ok: false; message: string; details?: unknown };

export async function saveSiteIdentityAction(payload: unknown): Promise<SaveSiteIdentityResult> {
  await requirePermission("site_identity", "update");

  const parsed = siteIdentityFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Invalid site identity settings",
      details: parsed.error.flatten(),
    };
  }

  try {
    await upsertSiteIdentity(parsed.data);
    revalidateTags([SITE_IDENTITY_TAG]);
    revalidatePath("/admin/site-identity");
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    console.error("[saveSiteIdentityAction]", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Unable to save site identity",
    };
  }
}
