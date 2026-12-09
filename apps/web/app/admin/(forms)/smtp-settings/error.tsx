"use client";

import { useEffect } from "react";

import { AdminPageError } from "@/components/admin-page-error";

export default function SmtpSettingsError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/smtp-settings]", error);
  }, [error]);

  return (
    <AdminPageError
      title="SMTP Settings could not load"
      message={
        error.message ||
        "Check the server console. Ensure migrations are applied (npm run db:deploy) and Prisma client is generated (npm run db:generate), then restart the dev server."
      }
    />
  );
}
