# @peanutsquare/plugin-insights

Site insights dashboard for any site in this CMS: Google Analytics 4, Search Console,
visits from AI assistants, a Meta ads Google Sheet, blog-post performance and
optimisation tips built from the site's own data. No site-specific code: each site
only sets its configuration.

## Configuration

Saved from **Admin → Plugins → Site insights → Settings** (`/admin/insights/settings`).
Any field left empty falls back to its environment variable:

| Setting | Env fallback |
| --- | --- |
| Site name | `INSIGHTS_SITE_NAME` |
| Site URL | `NEXT_PUBLIC_SITE_URL` |
| GA4 property ID | `GA4_PROPERTY_ID` |
| Search Console property | `GSC_SITE_URL` |
| Dashboard sheet ID | `DASHBOARD_SHEET_ID` |
| Paid ads tab | `INSIGHTS_PAID_SHEET_TAB` (default `Paid ads`) |
| Blog path prefix | `INSIGHTS_BLOG_PREFIX` (default `/blog/`) |
| Pricing page pattern | `INSIGHTS_PRICING_PATTERN` (default `^(/en)?/pricing`) |
| Trial / lead / form events | `INSIGHTS_TRIAL_EVENTS`, `INSIGHTS_LEAD_EVENTS`, `INSIGHTS_FORM_EVENTS` |
| CPL benchmark + label | `INSIGHTS_CPL_BENCHMARK`, `INSIGHTS_CPL_BENCHMARK_LABEL` |
| Excluded test hours | `INSIGHTS_EXCLUDE_DATE_HOURS` |

The secret is **env only**: `GOOGLE_SERVICE_ACCOUNT_JSON` (raw or base64 JSON key).
Give that service account's `client_email`:
- GA4: Viewer on the property,
- Search Console: a user on the property,
- the dashboard sheet: Viewer.

`INSIGHTS_FIXTURE=1` shows made-up example data in development only.

## Usage (server component)

```tsx
import { getInsights, parseRange, resolveInsightsConfig } from "@peanutsquare/plugin-insights/server";
import { InsightsDashboard } from "@peanutsquare/plugin-insights/dashboard";

const cfg = resolveInsightsConfig(savedSettings);
const payload = await getInsights(cfg, parseRange(searchParams.days), {
  countFormSubmissions: async (w) => ({ current: 0, previous: 0 }),
  loadContent: async () => ({ posts: [] }),
});
return <InsightsDashboard payload={payload} settingsHref="/admin/insights/settings" />;
```

The host passes database access in through `countFormSubmissions` and `loadContent`,
so the plugin works with MySQL or PostgreSQL.

Tailwind: add `../../plugins/*/src/**/*.{ts,tsx}` to the app's `content` globs.
