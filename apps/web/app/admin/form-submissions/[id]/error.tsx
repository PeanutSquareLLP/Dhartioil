"use client";

import { useEffect } from "react";

import { AdminPageError } from "@/components/admin-page-error";

export default function FormSubmissionDetailError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/form-submissions/detail]", error);
  }, [error]);

  return (
    <AdminPageError
      title="Submission could not load"
      message={error.message || "An unexpected error occurred while loading this submission."}
    />
  );
}
