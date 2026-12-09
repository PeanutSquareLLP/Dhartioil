"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  defaultRecipient?: string;
};

export function SmtpTestEmailForm({ defaultRecipient = "" }: Props) {
  const [to, setTo] = useState(defaultRecipient);
  const [pending, setPending] = useState(false);

  async function handleTest() {
    if (!to.trim()) {
      toast.error("Enter a recipient email");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/admin/smtp-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: to.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to send test email");
        return;
      }
      toast.success("Test email sent");
    } catch {
      toast.error("Failed to send test email");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <h2 className="text-sm font-semibold">Send test email</h2>
      <p className="text-xs text-muted-foreground">Uses the saved SMTP settings above.</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label htmlFor="smtp-test-to">Recipient</Label>
          <Input
            id="smtp-test-to"
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => void handleTest()}>
          {pending ? "Sending…" : "Send test"}
        </Button>
      </div>
    </div>
  );
}
