"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  clearStoredUtmParams,
  getStoredUtmParams,
  storeUtmParams,
  trackConversionBundle,
  trackMarketingEvent,
  trackMetaPageView,
  type UtmParameters,
} from "@peanutsquare/plugin-marketing";
import {
  CheckCircle2,
  Clock,
  Layers,
  RefreshCw,
  RotateCcw,
  Send,
  Tag,
  TrendingUp,
} from "lucide-react";

export function MarketingTestPanel() {
  const [utm, setUtm] = useState<UtmParameters | null>(null);
  const [testSource, setTestSource] = useState("google");
  const [testMedium, setTestMedium] = useState("cpc");
  const [testCampaign, setTestCampaign] = useState("spring_growth_2026");
  const [testTerm, setTestTerm] = useState("headless cms");
  const [testContent, setTestContent] = useState("hero_cta_button");
  const [lastAction, setLastAction] = useState("");
  const [dataLayerItems, setDataLayerItems] = useState<unknown[]>([]);

  const refreshState = () => {
    setUtm(getStoredUtmParams());
    if (typeof window !== "undefined") {
      const w = window as Window & { dataLayer?: unknown[] };
      setDataLayerItems([...(w.dataLayer || [])].slice(-6).reverse());
    }
  };

  useEffect(() => {
    refreshState();
  }, []);

  const handleSimulateUtm = () => {
    const payload: UtmParameters = {
      utm_source: testSource.trim() || undefined,
      utm_medium: testMedium.trim() || undefined,
      utm_campaign: testCampaign.trim() || undefined,
      utm_term: testTerm.trim() || undefined,
      utm_content: testContent.trim() || undefined,
      landing_url: typeof window !== "undefined" ? window.location.href : undefined,
      captured_at: new Date().toISOString(),
    };
    storeUtmParams(payload);
    refreshState();
    setLastAction("Simulated and stored campaign UTM attribution in sessionStorage + localStorage.");
  };

  const handleClearUtm = () => {
    clearStoredUtmParams();
    refreshState();
    setLastAction("Cleared all stored campaign attribution parameters.");
  };

  const handleFireLeadEvent = () => {
    trackConversionBundle({
      metaEvents: ["Lead"],
      gaEvents: [{ name: "generate_lead", params: { form_type: "admin_test" } }],
      sharedParams: {
        source: "admin_marketing_panel",
        utm_source: utm?.utm_source,
        utm_campaign: utm?.utm_campaign,
      },
    });
    refreshState();
    setLastAction("Dispatched conversion bundle (Meta 'Lead' + GA4 'generate_lead'). Checked with consent gating.");
  };

  const handleFirePageView = () => {
    trackMetaPageView();
    refreshState();
    setLastAction("Fired Meta PageView client event (gated on marketing consent).");
  };

  return (
    <div className="space-y-6">
      {/* Active Campaign Attribution */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Active Visitor Attribution (UTM)</h2>
              <p className="text-xs text-muted-foreground">
                Persisted in session memory and attached to consultation, contact, and popup form submissions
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
            <div className="text-xs font-medium text-muted-foreground">Source & Medium</div>
            <div className="mt-1 font-semibold text-sm">
              {utm?.utm_source || utm?.utm_medium ? (
                `${utm.utm_source || "direct"} / ${utm.utm_medium || "none"}`
              ) : (
                <span className="text-muted-foreground italic">Direct / Organic</span>
              )}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="text-xs font-medium text-muted-foreground">Campaign Name</div>
            <div className="mt-1 font-semibold text-sm">
              {utm?.utm_campaign || <span className="text-muted-foreground italic">None</span>}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4">
            <div className="text-xs font-medium text-muted-foreground">Captured At</div>
            <div className="mt-1 text-xs text-muted-foreground">
              {utm?.captured_at ? new Date(utm.captured_at).toLocaleString() : "No attribution logged yet"}
            </div>
          </div>
        </div>

        {lastAction && (
          <div className="mt-4 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {lastAction}
          </div>
        )}

        {/* Campaign Simulator Controls */}
        <div className="mt-6 border-t pt-5">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Simulate Incoming Campaign Click
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label className="text-xs">utm_source</Label>
              <Input
                value={testSource}
                onChange={(e) => setTestSource(e.target.value)}
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">utm_medium</Label>
              <Input
                value={testMedium}
                onChange={(e) => setTestMedium(e.target.value)}
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">utm_campaign</Label>
              <Input
                value={testCampaign}
                onChange={(e) => setTestCampaign(e.target.value)}
                className="mt-1 h-8 text-xs"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={handleSimulateUtm} className="gap-1.5">
              <Tag className="h-3.5 w-3.5" />
              Store Simulated Attribution
            </Button>
            <Button size="sm" variant="outline" onClick={handleClearUtm} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Attribution
            </Button>
            <Button size="sm" variant="secondary" onClick={handleFireLeadEvent} className="gap-1.5">
              <Send className="h-3.5 w-3.5" />
              Dispatch Test Lead Event
            </Button>
            <Button size="sm" variant="ghost" onClick={handleFirePageView}>
              Fire PageView
            </Button>
          </div>
        </div>
      </div>

      {/* Live DataLayer Activity */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b pb-3 mb-4">
          <Layers className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Recent window.dataLayer Events</h3>
        </div>
        {dataLayerItems.length > 0 ? (
          <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 font-mono text-[11px] text-zinc-300">
            {JSON.stringify(dataLayerItems, null, 2)}
          </pre>
        ) : (
          <p className="text-xs text-muted-foreground italic">
            No events pushed to window.dataLayer yet in this window session.
          </p>
        )}
      </div>
    </div>
  );
}
