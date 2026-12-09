"use client";

import { useEffect, useState } from "react";
import {
  acceptAllConsent,
  COOKIE_CONSENT_COOKIE_NAME,
  COOKIE_CONSENT_STORAGE_KEY,
  readConsentFromDocumentCookie,
  readConsentFromLocalStorage,
  rejectAllConsent,
  saveCustomConsent,
  type CookieConsentState,
} from "@peanutsquare/plugin-consent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Cookie,
  Eye,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export function CookieConsentTestPanel() {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [showPreviewBanner, setShowPreviewBanner] = useState(false);
  const [lastAction, setLastAction] = useState<string>("");

  const refreshState = () => {
    const fromStorage = readConsentFromLocalStorage();
    const fromCookie = readConsentFromDocumentCookie();
    setConsent(fromStorage ?? fromCookie);
  };

  useEffect(() => {
    refreshState();
  }, []);

  const handleAcceptAll = () => {
    acceptAllConsent();
    refreshState();
    setLastAction("Accepted All (Analytics: Granted, Marketing: Granted)");
  };

  const handleRejectAll = () => {
    rejectAllConsent();
    refreshState();
    setLastAction("Rejected Optional (Analytics: Denied, Marketing: Denied)");
  };

  const handleCustomAnalyticsOnly = () => {
    saveCustomConsent({ analytics: true, marketing: false });
    refreshState();
    setLastAction("Custom Saved (Analytics: Granted, Marketing: Denied)");
  };

  const handleReset = () => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(COOKIE_CONSENT_STORAGE_KEY);
        document.cookie = `${COOKIE_CONSENT_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
      }
    } catch {
      // ignore
    }
    setConsent(null);
    setLastAction("Cleared consent cookies & localStorage cache. Fresh visitor state restored.");
  };

  return (
    <div className="space-y-6">
      {/* Current Browser Consent State */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Cookie className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Active Browser State</h2>
              <p className="text-xs text-muted-foreground">
                Read live from <code className="rounded bg-muted px-1.5 py-0.5">{COOKIE_CONSENT_STORAGE_KEY}</code> in your current session
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={refreshState} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="text-xs font-medium text-muted-foreground">Decision Status</div>
            <div className="mt-2 flex items-center gap-2">
              {consent?.decided ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">Decided</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-amber-500" />
                  <span className="font-semibold text-amber-500">Not Decided (Pending)</span>
                </>
              )}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {consent?.decided ? `Saved: ${consent.updatedAt || "N/A"}` : "Banner will show for new visits"}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="text-xs font-medium text-muted-foreground">Analytics Consent</div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant={consent?.analytics ? "default" : "secondary"}>
                {consent?.analytics ? "Granted" : "Denied / Blocked"}
              </Badge>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Google Tag Manager, GA4, Hotjar
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="text-xs font-medium text-muted-foreground">Marketing Consent</div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant={consent?.marketing ? "default" : "secondary"}>
                {consent?.marketing ? "Granted" : "Denied / Blocked"}
              </Badge>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Meta Pixel & Conversions API
            </div>
          </div>
        </div>

        {lastAction && (
          <div className="mt-4 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {lastAction}
          </div>
        )}

        {/* Action Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-4">
          <Button onClick={handleAcceptAll} size="sm" className="gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Accept All Cookies
          </Button>
          <Button onClick={handleRejectAll} variant="outline" size="sm" className="gap-2">
            <XCircle className="h-4 w-4" />
            Reject Optional Cookies
          </Button>
          <Button onClick={handleCustomAnalyticsOnly} variant="secondary" size="sm">
            Analytics Only
          </Button>
          <Button onClick={handleReset} variant="destructive" size="sm" className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Reset / Clear Consent
          </Button>
          <Button
            onClick={() => setShowPreviewBanner(!showPreviewBanner)}
            variant="ghost"
            size="sm"
            className="gap-2 ml-auto"
          >
            <Eye className="h-4 w-4" />
            {showPreviewBanner ? "Hide Live Banner" : "Preview Banner Here"}
          </Button>
        </div>
      </div>

      {/* Embedded Live Banner Simulation */}
      {showPreviewBanner && (
        <div className="rounded-xl border border-primary/30 bg-card p-6 shadow-md">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-primary">Live Cookie Banner Visual Preview</h3>
            <span className="text-xs text-muted-foreground">Embedded demo rendered from plugin components</span>
          </div>
          <div className="rounded-lg bg-zinc-950 p-6 text-zinc-100">
            <h4 className="text-base font-semibold">We use cookies</h4>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              We use analytics and marketing cookies to measure traffic and attribute leads from ads and content. You can accept all, reject optional cookies, or manage preferences.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" className="bg-[#0072bc] hover:bg-[#005a96] text-white" onClick={handleAcceptAll}>
                Accept all
              </Button>
              <Button size="sm" variant="secondary" onClick={handleRejectAll}>
                Reject
              </Button>
              <Button size="sm" variant="ghost" className="text-zinc-400 underline" onClick={handleCustomAnalyticsOnly}>
                Manage
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Script Gating Matrix */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b pb-4">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <div>
            <h3 className="text-base font-semibold">Script Gating & Compliance Matrix</h3>
            <p className="text-xs text-muted-foreground">
              How third-party tags and trackers are governed by visitor consent
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y text-xs">
          <div className="flex items-center justify-between py-3">
            <div>
              <span className="font-semibold text-foreground">Strictly Necessary</span>
              <p className="text-muted-foreground">Session auth tokens, CSRF protection, core app state</p>
            </div>
            <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400">
              Always Allowed
            </Badge>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <span className="font-semibold text-foreground">Analytics Category</span>
              <p className="text-muted-foreground">Google Tag Manager, Google Analytics 4, Hotjar heatmaps</p>
            </div>
            <Badge variant={consent?.analytics ? "default" : "secondary"}>
              {consent?.analytics ? "Gated: Loaded" : "Gated: Blocked"}
            </Badge>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <span className="font-semibold text-foreground">Marketing Category</span>
              <p className="text-muted-foreground">Meta Pixel, Meta Conversions API (CAPI) lead attribution</p>
            </div>
            <Badge variant={consent?.marketing ? "default" : "secondary"}>
              {consent?.marketing ? "Gated: Loaded" : "Gated: Blocked"}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
