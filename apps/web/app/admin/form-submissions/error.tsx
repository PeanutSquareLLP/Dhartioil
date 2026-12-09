"use client";

import { useEffect } from "react";

import { AdminPageError } from "@/components/admin-page-error";

export default function FormSubmissionsError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/form-submissions]", error);
  }, [error]);

  return (
    <AdminPageError
      title="Form Submissions could not load"
      message={
        error.message ||
        "Check the server console. Ensure migrations are applied (npm run db:deploy) and Prisma client is generated (npm run db:generate), then restart the dev server."
      }
    />
  );
}
