import type { PluginId } from "./catalog";

export function generatePluginReadme(pluginId: PluginId): string {
  switch (pluginId) {
    case "recaptcha":
      return `# @peanutsquare/plugin-recaptcha

Google reCAPTCHA v2 and v3 checks for React forms.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`react-google-recaptcha\`, \`react-google-recaptcha-v3\`).

## Client

\`\`\`tsx
import { RecaptchaProvider, useRecaptcha } from "@peanutsquare/plugin-recaptcha";

export function App() {
  return (
    <RecaptchaProvider
      config={{
        enabled: true,
        version: "V3",
        siteKey: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? null,
      }}
    >
      <ContactForm />
    </RecaptchaProvider>
  );
}

function ContactForm() {
  const { getRecaptchaToken } = useRecaptcha();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const token = await getRecaptchaToken("contact_form");
    await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  }

  return <form onSubmit={handleSubmit}>...</form>;
}
\`\`\`

## Server

\`\`\`ts
import { verifyRecaptchaTokenWithSecret } from "@peanutsquare/plugin-recaptcha/server";

export async function POST(req: Request) {
  const { token } = await req.json();
  const result = await verifyRecaptchaTokenWithSecret({
    secret: process.env.RECAPTCHA_SECRET_KEY ?? "",
    token,
    version: "V3",
    minScore: 0.5,
  });

  if (!result.ok) {
    return Response.json({ error: result.message }, { status: 400 });
  }

  return Response.json({ ok: true });
}
\`\`\`
`;

    case "consent":
      return `# @peanutsquare/plugin-consent

Cookie banner that stores analytics and marketing choices.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`lucide-react\`).

## Usage

\`\`\`tsx
import {
  CookieConsentProvider,
  CookieConsentBanner,
  useCookieConsent,
} from "@peanutsquare/plugin-consent";

export function App({ children }: { children: React.ReactNode }) {
  return (
    <CookieConsentProvider>
      {children}
      <CookieConsentBanner />
    </CookieConsentProvider>
  );
}

export function AnalyticsGate() {
  const { consent } = useCookieConsent();
  if (!consent.marketing) return null;
  return null;
}
\`\`\`
`;

    case "meta-capi":
      return `# @peanutsquare/plugin-meta-capi

Server-side Meta Conversions API events. Email and phone values are normalized and hashed before they are sent.

\`sendMetaCapiEvent\` reads \`META_PIXEL_ID\` and \`META_CAPI_ACCESS_TOKEN\` from the environment when you omit the config argument. It returns \`false\` when marketing consent is missing.

## Usage

\`\`\`ts
import { createTrackingEventId, sendMetaCapiEvent } from "@peanutsquare/plugin-meta-capi";

export async function POST(req: Request) {
  const data = await req.json();

  const sent = await sendMetaCapiEvent(
    {
      eventName: "Lead",
      eventId: createTrackingEventId(),
      eventSourceUrl: "https://example.com/contact",
      cookieHeader: req.headers.get("cookie"),
      userData: {
        email: data.email,
        phone: data.phone,
        clientIp: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      },
      customData: {
        currency: "USD",
        value: 100,
      },
    },
    {
      pixelId: process.env.META_PIXEL_ID,
      accessToken: process.env.META_CAPI_ACCESS_TOKEN,
    },
  );

  return Response.json({ ok: sent });
}
\`\`\`
`;

    case "marketing":
      return `# @peanutsquare/plugin-marketing

Browser tracking for UTM visits, page views, and conversion events. Pixel and analytics calls run only after the matching cookie consent is granted.

## Usage

\`\`\`tsx
import { ContentViewTracker, MarketingTracker } from "@peanutsquare/plugin-marketing";
import { trackMarketingEvent } from "@peanutsquare/plugin-marketing/client";

export function App() {
  return (
    <>
      <MarketingTracker captureUtm trackPageView />
      <ContentViewTracker contentName="Home" contentId="home" contentCategory="Landing" />
    </>
  );
}

trackMarketingEvent({
  metaEvent: "Lead",
  gaEvent: "generate_lead",
  params: { button_id: "hero-quote" },
});
\`\`\`
`;

    case "home-popup":
      return `# @peanutsquare/plugin-home-popup

Timed home-page popup with a short lead form. Dismissal is remembered for the browser session when \`showOncePerSession\` is true.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`framer-motion\`, \`lucide-react\`, \`zod\`, \`@radix-ui/react-dialog\`).

## Usage

\`\`\`tsx
import { createDefaultHomePopupSettings, HomePopupModal } from "@peanutsquare/plugin-home-popup";

const settings = createDefaultHomePopupSettings();

export function HomePage() {
  return (
    <HomePopupModal
      config={{
        ...settings,
        enabled: true,
        delaySeconds: 5,
        showOncePerSession: true,
      }}
      onSuccessRedirect={() => {
        window.location.assign("/thank-you");
      }}
    />
  );
}
\`\`\`
`;

    case "insights":
      return `# @peanutsquare/plugin-insights

Site insights dashboard: GA4, Search Console, AI-assistant referrals, a Meta ads Google Sheet, blog posts and optimisation tips.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`lucide-react\`). Set \`GOOGLE_SERVICE_ACCOUNT_JSON\` and either save settings or set \`GA4_PROPERTY_ID\`, \`GSC_SITE_URL\`, \`DASHBOARD_SHEET_ID\`.

## Usage

\`\`\`tsx
import { getInsights, parseRange, resolveInsightsConfig } from "@peanutsquare/plugin-insights/server";
import { InsightsDashboard } from "@peanutsquare/plugin-insights/dashboard";

const payload = await getInsights(resolveInsightsConfig(null), parseRange("28"));
return <InsightsDashboard payload={payload} />;
\`\`\`
`;

    case "security":
      return `# @peanutsquare/plugin-security

Request firewall: IP allow/block lists (CIDR, IPv4/IPv6), country rules, per-path rate limits, known-scanner blocking, security header toggles and a blocked-request log.

## Install

Copy this folder into your project. No runtime dependencies. Supply the visitor country yourself (for example with the free \`geoip-lite\` package).

## Usage

\`\`\`ts
import { evaluateRequest, parseSecuritySettings } from "@peanutsquare/plugin-security/server";

const decision = evaluateRequest({ ip, path, method, userAgent, country }, parseSecuritySettings(saved));
if (decision.action === "block") return new Response("Access denied", { status: 403 });
\`\`\`

Off by default; when enabled it starts in monitor mode (log only).
`;

    case "zernio":
      return `# @peanutsquare/plugin-zernio

Zernio (https://zernio.com) social publishing client: channel catalog, OAuth connect URLs, account listing and post scheduling, including Google Business Profile post fields (call-to-action, events, offers).

## Install

Copy this folder into your project. No runtime dependencies.

## Usage

\`\`\`ts
import { buildZernioPostBody, createZernioClient } from "@peanutsquare/plugin-zernio/server";

const zernio = createZernioClient(apiKeyFromYourSettings);
await zernio.createPost(buildZernioPostBody({ content, mediaUrls, targets, options, scheduledFor, timezone, cmsPostId }));
\`\`\`

Off by default in the CMS. The API key is stored in plugin settings, never in code.
`;

    case "google-jobs":
      return `# @peanutsquare/plugin-google-jobs

Google for Jobs: schema.org JobPosting JSON-LD for job pages, a validator for Google's required properties, and an optional Google Indexing API client. No runtime dependencies.

## Usage

\`\`\`tsx
import { buildJobPostingJsonLd, serializeJsonLd, parseGoogleJobsSettings } from "@peanutsquare/plugin-google-jobs";
import { parseServiceAccount, publishUrlNotification } from "@peanutsquare/plugin-google-jobs/server";

const ld = buildJobPostingJsonLd(job, parseGoogleJobsSettings(saved), { siteUrl, url, directApply: true });
if (ld) return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ld) }} />;

await publishUrlNotification(parseServiceAccount(json)!, url, "URL_UPDATED");
\`\`\`

Off by default in the CMS. For the Indexing API, add the service account's email as an Owner of the Search Console property.
`;

    case "tawk":
      return `# @peanutsquare/plugin-tawk

Tawk.to live chat widget. Property ID and widget ID come from saved settings, not code.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`@tawk.to/tawk-messenger-react\`).

## Usage

\`\`\`tsx
import { parseTawkSettings } from "@peanutsquare/plugin-tawk";
import { TawkChat } from "@peanutsquare/plugin-tawk/client";

<TawkChat settings={parseTawkSettings(saved)} />;
\`\`\`

\`TawkChat\` renders nothing until the plugin is enabled and both IDs are valid. \`parseTawkSettings\` also accepts a pasted Direct Chat Link (https://tawk.to/chat/<propertyId>/<widgetId>).
`;

    case "ai-visibility":
      return `# @peanutsquare/plugin-ai-visibility

Daily AI search visibility checks. Runs buyer prompts on ChatGPT, Gemini, Perplexity, Claude and Google AI Overviews, records which brands each answer names (and in what order) and which sites it cites, then builds a ranked fix list.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`lucide-react\`, \`@anthropic-ai/sdk\`).

API keys are read from the environment only: \`OPENAI_API_KEY\`, \`GEMINI_API_KEY\`, \`PERPLEXITY_API_KEY\`, \`ANTHROPIC_API_KEY\`, \`SERPAPI_API_KEY\`. Engines without a key are skipped.

## Usage

\`\`\`tsx
import { runVisibility, buildVisibilityReport, resolveVisibilitySettings } from "@peanutsquare/plugin-ai-visibility/server";
import { AiVisibilityPanel } from "@peanutsquare/plugin-ai-visibility/panel";

await runVisibility(store, resolveVisibilitySettings(saved), { trigger: "cron" });
const report = buildVisibilityReport({ rows, prevRows, window, settings, runs });
<AiVisibilityPanel load={{ status: "ok", report }} backHref="/admin/insights" />;
\`\`\`

\`store\` is a \`VisibilityStore\` you implement over your database (see \`src/types.ts\`).
`;

    case "job-desk":
      return `# @peanutsquare/plugin-job-desk

Job listings and a career application form.

## Install

Copy this folder into your project and install its dependencies (\`react\`, \`react-dom\`, \`lucide-react\`, \`zod\`).

## Usage

\`\`\`tsx
import { CareerApplicationForm, JobListings } from "@peanutsquare/plugin-job-desk";
import type { CareerJob } from "@peanutsquare/plugin-job-desk";

const jobs: CareerJob[] = [
  {
    id: "full-stack-engineer",
    title: "Senior Full Stack Engineer",
    department: "Engineering",
    location: "Remote",
    type: "Full-time",
    experience: "4+ years",
    description: "Build web applications with React and TypeScript.",
    requirements: ["TypeScript", "React"],
  },
];

export function CareersPage() {
  return <JobListings jobs={jobs} />;
}

export function ApplyPage() {
  return (
    <CareerApplicationForm
      job={{ id: "full-stack-engineer", title: "Senior Full Stack Engineer" }}
      apiEndpoint="/api/forms/career-application"
    />
  );
}
\`\`\`
`;
  }
}

export function generateSuiteReadme(): string {
  return `# Peanut Square plugins

This archive contains twelve packages you can copy into another React project:

1. \`@peanutsquare/plugin-recaptcha\` — form checks with Google reCAPTCHA v2 or v3.
2. \`@peanutsquare/plugin-consent\` — cookie banner for analytics and marketing choices.
3. \`@peanutsquare/plugin-meta-capi\` — server-side Meta conversion events.
4. \`@peanutsquare/plugin-marketing\` — browser page views, UTM visits, and conversion events.
5. \`@peanutsquare/plugin-home-popup\` — timed home-page popup and lead form.
6. \`@peanutsquare/plugin-job-desk\` — job listings and career applications.
7. \`@peanutsquare/plugin-insights\` — site insights dashboard (GA4, Search Console, AI referrals, ads, blog).
8. \`@peanutsquare/plugin-security\` — request firewall: IP and country rules, rate limits, bot blocking, security headers.
9. \`@peanutsquare/plugin-zernio\` — social publishing through Zernio: channel connections and scheduled posts.
10. \`@peanutsquare/plugin-google-jobs\` — Google for Jobs structured data, sitemap entries and Indexing API notifications.
11. \`@peanutsquare/plugin-tawk\` — Tawk.to live chat widget, configured from saved settings.
12. \`@peanutsquare/plugin-ai-visibility\` — daily AI search visibility checks: brand rank, competitors, cited sources and a fix list.

Each folder under \`plugins/\` has its own \`package.json\`, \`tsconfig.json\`, and \`README.md\`.

Copy a plugin folder into your app, install its dependencies, then import from the package name shown in that folder's README.
`;
}
