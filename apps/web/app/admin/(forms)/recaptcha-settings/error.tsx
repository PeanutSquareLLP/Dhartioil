"use client";

import { useEffect } from "react";

import { AdminPageError } from "@/components/admin-page-error";

export default function RecaptchaSettingsError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/recaptcha-settings]", error);
  }, [error]);

  return (
    <AdminPageError
      title="reCAPTCHA Settings could not load"
      message={error.message || "Check server logs and database migrations."}
    />
  );
}
