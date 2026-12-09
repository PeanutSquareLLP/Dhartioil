"use server";

import { revalidatePath } from "next/cache";
import { revalidateTags } from "@/lib/revalidate";
import {
  HOME_POPUP_CONFIG_TAG,
  upsertHomePopupSettings,
} from "@/lib/forms/home-popup-config";
import { homePopupSettingsSchema } from "@/lib/forms/home-popup-schema";
import { requirePermission } from "@/lib/rbac";

export type SaveHomePopupSettingsResult =
  | { ok: true }
  | { ok: false; message: string; details?: unknown };

export async function saveHomePopupSettingsAction(
  payload: unknown,
): Promise<SaveHomePopupSettingsResult> {
  await requirePermission("home_popup", "update");

  const parsed = homePopupSettingsSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Invalid popup settings",
      details: parsed.error.flatten(),
    };
  }

  try {
    await upsertHomePopupSettings(parsed.data);
    revalidateTags([HOME_POPUP_CONFIG_TAG]);
    revalidatePath("/admin/home-popup");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[saveHomePopupSettingsAction]", err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Unable to save settings",
    };
  }
}
