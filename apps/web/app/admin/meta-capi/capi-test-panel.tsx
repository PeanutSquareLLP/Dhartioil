"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Layers,
  Send,
  Sparkles,
} from "lucide-react";
import { testMetaCapiDispatchAction, type TestCapiResult } from "./actions";
import type { MetaStandardEvent } from "@peanutsquare/plugin-meta-capi";

interface CapiTestPanelProps {
  pixelIdConfigured: boolean;
  tokenConfigured: boolean;
  maskedPixelId: string;
}

export function MetaCapiTestPanel({
  pixelIdConfigured,
  tokenConfigured,
  maskedPixelId,
}: CapiTestPanelProps) {
  const [eventName, setEventName] = useState<MetaStandardEvent>("Lead");
  const [testEmail, setTestEmail] = useState("diagnostic@peanutsquare.com");
  const [testPhone, setTestPhone] = useState("+15551234567");
  const [testEventCode, setTestEventCode] = useState("");
  const [result, setResult] = useState<TestCapiResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleDispatch = () => {
    startTransition(async () => {
      const res = await testMetaCapiDispatchAction({
        eventName,
        email: testEmail,
        phone: testPhone,
        testEventCode,
      });
      setResult(res);
    });
  };

  return (
    <div className="space-y-6">
      {/* Environment Diagnostics */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">META_PIXEL_ID</span>
            <Badge
              variant={pixelIdConfigured ? "default" : "secondary"}
              className={pixelIdConfigured ? "" : "border-amber-500/40 text-amber-600 dark:text-amber-400"}
            >
              {pixelIdConfigured ? "Configured" : "Missing"}
            </Badge>
          </div>
          <p className="mt-2 text-sm font-semibold text-foreground">
            {pixelIdConfigured ? maskedPixelId : "Not set in environment"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Target pixel dataset for server event routing
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">META_CAPI_ACCESS_TOKEN</span>
            <Badge
              variant={tokenConfigured ? "default" : "secondary"}
              className={tokenConfigured ? "" : "border-amber-500/40 text-amber-600 dark:text-amber-400"}
            >
              {tokenConfigured ? "Configured" : "Missing"}
            </Badge>
          </div>
          <p className="mt-2 text-sm font-semibold text-foreground">
            {tokenConfigured ? "••••••••••••••••••••" : "Not set in environment"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            System user token with ads_management / conversions permissions
          </p>
        </div>
      </div>

      {/* Interactive Dispatcher */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="border-b pb-4 mb-5">
          <h2 className="text-base font-semibold">Test Event Dispatcher</h2>
          <p className="text-xs text-muted-foreground">
            Simulate a server-side conversion event sent directly to Meta Graph API v21.0
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="eventName" className="text-xs font-medium">Event Name</Label>
            <select
              id="eventName"
              value={eventName}
              onChange={(e) => setEventName(e.target.value as MetaStandardEvent)}
              className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="Lead">Lead</option>
              <option value="PageView">PageView</option>
              <option value="Contact">Contact</option>
              <option value="Schedule">Schedule</option>
              <option value="CompleteRegistration">CompleteRegistration</option>
              <option value="ViewContent">ViewContent</option>
            </select>
          </div>

          <div>
            <Label htmlFor="testEventCode" className="text-xs font-medium">
              Meta Test Event Code (Optional)
            </Label>
            <Input
              id="testEventCode"
              placeholder="e.g. TEST12345 (from Events Manager)"
              value={testEventCode}
              onChange={(e) => setTestEventCode(e.target.value)}
              className="mt-1.5 h-9 text-xs font-mono"
            />
          </div>

          <div>
            <Label htmlFor="testEmail" className="text-xs font-medium">Test Email (will be SHA-256 hashed)</Label>
            <Input
              id="testEmail"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              className="mt-1.5 h-9 text-xs"
            />
          </div>

          <div>
            <Label htmlFor="testPhone" className="text-xs font-medium">Test Phone (will be SHA-256 hashed)</Label>
            <Input
              id="testPhone"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              className="mt-1.5 h-9 text-xs"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t pt-4">
          <Button
            onClick={handleDispatch}
            disabled={isPending || !tokenConfigured || !pixelIdConfigured}
            size="sm"
            className="gap-2"
          >
            {isPending ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                Dispatching to Meta...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Send Diagnostic Event
              </>
            )}
          </Button>

          {(!tokenConfigured || !pixelIdConfigured) && (
            <span className="text-xs text-amber-500 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              Configure META_PIXEL_ID and META_CAPI_ACCESS_TOKEN in .env to test live
            </span>
          )}
        </div>

        {/* Result Output */}
        {result && (
          <div className="mt-6 rounded-lg border p-4 text-xs">
            <div className="flex items-center gap-2 mb-2 font-semibold">
              {result.success ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-400">Meta CAPI Accepted Event</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-rose-500" />
                  <span className="text-rose-500">Dispatch Failed</span>
                </>
              )}
            </div>

            <pre className="overflow-x-auto rounded bg-zinc-950 p-3 font-mono text-[11px] text-zinc-200 mt-2">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
