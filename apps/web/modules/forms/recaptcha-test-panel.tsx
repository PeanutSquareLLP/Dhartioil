"use client";

import { useCallback, useRef, useState } from "react";
import {
  GoogleReCaptchaProvider,
  ReCAPTCHA,
  statusLabel,
  useGoogleReCaptcha,
  type RecaptchaAdminStatus,
} from "@peanutsquare/plugin-recaptcha";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { RecaptchaVersion } from "@repo/db";

type Props = {
  enabled: boolean;
  version: RecaptchaVersion;
  siteKey: string | null;
  initialStatus: RecaptchaAdminStatus;
};

function TestButtonV3({ onResult }: { onResult: (status: RecaptchaAdminStatus, message?: string) => void }) {
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [pending, setPending] = useState(false);

  async function runTest() {
    setPending(true);
    try {
      const token = await executeRecaptcha?.("admin_recaptcha_test");
      if (!token) {
        toast.error("Could not get reCAPTCHA token");
        return;
      }
      const res = await fetch("/api/admin/recaptcha-settings/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as { ok?: boolean; status?: RecaptchaAdminStatus; message?: string };
      if (data.ok) {
        toast.success("Verification succeeded");
        onResult(data.status ?? "connected");
      } else {
        toast.error(data.message ?? "Verification failed");
        onResult(data.status ?? "invalid_key", data.message);
      }
    } catch {
      toast.error("Test request failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" variant="secondary" disabled={pending} onClick={() => void runTest()}>
      {pending ? "Verifying…" : "Run test verification"}
    </Button>
  );
}

function TestPanelV2({
  siteKey,
  onResult,
}: {
  siteKey: string;
  onResult: (status: RecaptchaAdminStatus, message?: string) => void;
}) {
  const ref = useRef<ReCAPTCHA | null>(null);
  const [pending, setPending] = useState(false);

  async function runTest() {
    const token = ref.current?.getValue();
    if (!token) {
      toast.error("Complete the reCAPTCHA checkbox first");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/admin/recaptcha-settings/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as { ok?: boolean; status?: RecaptchaAdminStatus; message?: string };
      if (data.ok) {
        toast.success("Verification succeeded");
        onResult(data.status ?? "connected");
      } else {
        toast.error(data.message ?? "Verification failed");
        onResult(data.status ?? "invalid_key", data.message);
      }
    } catch {
      toast.error("Test request failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <ReCAPTCHA ref={ref} sitekey={siteKey} />
      <Button type="button" variant="secondary" disabled={pending} onClick={() => void runTest()}>
        {pending ? "Verifying…" : "Run test verification"}
      </Button>
    </div>
  );
}

export function RecaptchaTestPanel({ enabled, version, siteKey, initialStatus }: Props) {
  const [status, setStatus] = useState<RecaptchaAdminStatus>(initialStatus);
  const [statusMessage, setStatusMessage] = useState<string | undefined>();

  const onResult = useCallback((next: RecaptchaAdminStatus, message?: string) => {
    setStatus(next);
    setStatusMessage(message);
  }, []);

  if (!enabled) {
    return (
      <p className="text-sm text-muted-foreground">
        Enable reCAPTCHA and save settings to run a connection test.
      </p>
    );
  }

  if (!siteKey?.trim()) {
    return <p className="text-sm text-muted-foreground">Save a site key before testing.</p>;
  }

  const badgeClass =
    status === "connected"
      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
      : status === "invalid_key"
        ? "bg-destructive/15 text-destructive"
        : status === "disabled"
          ? "bg-muted text-muted-foreground"
          : "bg-amber-500/15 text-amber-950 dark:text-amber-100";

  return (
    <div className="rounded-xl border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Status</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
          {statusLabel(status)}
        </span>
      </div>
      {statusMessage ? <p className="text-xs text-muted-foreground">{statusMessage}</p> : null}
      <p className="text-xs text-muted-foreground">
        Register your domain at{" "}
        <a href="https://www.google.com/recaptcha/admin" target="_blank" rel="noreferrer" className="underline">
          Google reCAPTCHA
        </a>
        . Google test keys work on localhost.
      </p>
      {version === "V3" ? (
        <GoogleReCaptchaProvider reCaptchaKey={siteKey}>
          <TestButtonV3 onResult={onResult} />
        </GoogleReCaptchaProvider>
      ) : (
        <TestPanelV2 siteKey={siteKey} onResult={onResult} />
      )}
    </div>
  );
}
