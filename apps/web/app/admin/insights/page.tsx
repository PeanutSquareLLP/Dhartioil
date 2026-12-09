import type { Metadata } from "next";

import { AiVisibilityPanel, type RunNotice } from "@peanutsquare/plugin-ai-visibility/panel";
import { isVisibilityFixtureMode, visibilityFixture } from "@peanutsquare/plugin-ai-visibility/server";
import { InsightsDashboard } from "@peanutsquare/plugin-insights/dashboard";
import { getInsights, insightsFixture, isFixtureMode, parseInsightsRange } from "@peanutsquare/plugin-insights/server";
import { InsightsDateRange } from "@/app/admin/insights/date-range-control";
import { runVisibilityNowAction } from "@/app/admin/insights/ai-visibility/actions";
import { loadVisibilityReport } from "@/lib/plugins/ai-visibility-host";
import { createInsightsHost, getInsightsConfig } from "@/lib/plugins/insights-host";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Site insights | Admin",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

const RUN_NOTICES = new Set(["started", "no_engines", "no_prompts", "running", "forbidden"]);
const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export default async function AdminInsightsPage(props: PageProps) {
  const sp = (await props.searchParams) ?? {};
  const range = parseInsightsRange({ days: sp.days, from: sp.from, to: sp.to });
  const cfg = await getInsightsConfig();
  const payload = isFixtureMode()
    ? insightsFixture(cfg, range)
    : await getInsights(cfg, range, createInsightsHost(cfg.siteUrl), { refresh: sp.refresh === "1" });

  const aiLoad = isVisibilityFixtureMode()
    ? { status: "ok" as const, report: visibilityFixture(payload.window) }
    : await loadVisibilityReport(payload.window);
  const rangeQs = payload.days == null ? `from=${payload.window.start}&to=${payload.window.end}` : `days=${payload.days}`;
  const run = one(sp.run);
  const notice = run && RUN_NOTICES.has(run) ? (run as RunNotice) : null;

  return (
    <InsightsDashboard
      payload={payload}
      basePath="/admin/insights"
      settingsHref="/admin/insights/settings"
      initialTab={one(sp.tab) === "ai" ? "ai" : null}
      rangePicker={<InsightsDateRange start={payload.window.start} end={payload.window.end} basePath="/admin/insights" />}
      aiPanel={
        <AiVisibilityPanel
          load={aiLoad}
          runAction={runVisibilityNowAction}
          backHref={`/admin/insights?${rangeQs}`}
          settingsHref="/admin/insights/ai-visibility"
          notice={notice}
        />
      }
    />
  );
}
