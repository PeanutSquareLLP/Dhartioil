"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { clearApiKeyRevealCookieAction } from "./api-key.actions";
import { CopyableField } from "./copyable-field";

type Props = {
  plaintext: string;
  keyId: string;
  apiBaseUrl: string;
};

export function ApiKeyRevealBanner({ plaintext, keyId, apiBaseUrl }: Props) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);

  async function dismiss() {
    setHidden(true);
    try {
      await clearApiKeyRevealCookieAction(keyId);
    } catch {
      /* ignore */
    }
    router.replace(`/admin/api-keys/${keyId}`);
  }

  if (hidden) return null;

  return (
    <div className="space-y-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
      <p className="font-medium">
        Copy the API URL and key now — the key will not be shown again after you dismiss this.
      </p>
      <CopyableField label="API base URL" value={apiBaseUrl} />
      <CopyableField label="API key" value={plaintext} />
      <div className="flex justify-end">
        <Button type="button" size="sm" variant="outline" onClick={() => void dismiss()}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
