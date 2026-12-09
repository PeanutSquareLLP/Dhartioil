"use client";

import { toast } from "sonner";

export type AdminToastLabels = {
  success: string;
  /** Shown when the thrown value is not a redirect */
  error?: string;
};

/** Next.js `redirect()` throws an error with this digest prefix (App Router). */
function isAppRouterRedirect(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const d = (err as { digest?: unknown }).digest;
  return typeof d === "string" && d.startsWith("NEXT_REDIRECT");
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Run an async admin mutation with Sonner toasts. Re-throws redirect errors
 * after success toast so Next.js navigation still runs.
 * Returns `undefined` on non-redirect failure (after error toast).
 */
export async function runWithAdminToast<T>(labels: AdminToastLabels, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    const out = await fn();
    toast.success(labels.success);
    return out;
  } catch (err) {
    if (isAppRouterRedirect(err)) {
      toast.success(labels.success);
      throw err;
    }
    toast.error(errorMessage(err, labels.error ?? "Something went wrong"));
    return undefined;
  }
}
