"use client";

import type { FormHTMLAttributes, ReactNode } from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { runWithAdminToast } from "@/lib/admin-mutation";

type Props = {
  action: (formData: FormData) => Promise<void | unknown>;
  successToast: string;
  errorToast?: string;
  afterSuccess?: () => void;
  /** Skip the extra server render after a redirect. The destination page loads on its own. */
  refreshOnRedirect?: boolean;
  children?: ReactNode;
} & Omit<FormHTMLAttributes<HTMLFormElement>, "action">;

function getRedirectUrl(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const d = (err as { digest?: unknown }).digest;
  if (typeof d !== "string" || !d.startsWith("NEXT_REDIRECT")) return null;
  const parts = d.split(";");
  return parts[2] || null;
}

/**
 * Client form wrapper for server actions that may call `redirect()` — shows
 * toast on success (including before redirect) and toast on real errors.
 */
export function AdminServerForm({
  action,
  successToast,
  errorToast,
  afterSuccess,
  refreshOnRedirect = true,
  children,
  onSubmit,
  ...rest
}: Props) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <form
      {...rest}
      data-pending={pending ? "true" : undefined}
      onSubmit={(e) => {
        onSubmit?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          try {
            await runWithAdminToast(
              { success: successToast, error: errorToast },
              async () => {
                await action(fd);
                afterSuccess?.();
              },
            );
          } catch (err) {
            const url = getRedirectUrl(err);
            if (url) {
              afterSuccess?.();
              router.push(url);
              if (refreshOnRedirect) router.refresh();
            } else {
              throw err;
            }
          }
        });
      }}
    >
      {children}
    </form>
  );
}
