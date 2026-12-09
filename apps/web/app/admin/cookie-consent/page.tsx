import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Code2, ExternalLink } from "lucide-react";
import { CookieConsentTestPanel } from "./consent-test-panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default function AdminCookieConsentPage() {
  return (
    <div className="max-w-4xl space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/admin/plugins"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Plugins
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Cookie Consent Plugin</h1>
            <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Active (Standalone)
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            GDPR & CCPA compliant cookie banner with granular preference gating and dataLayer triggers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/" target="_blank" className="gap-1.5">
              <span>View Public Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Live Interactive Test Panel */}
      <CookieConsentTestPanel />

      {/* Standalone Usage / Developer Documentation */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b pb-3 mb-4">
          <Code2 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Standalone Usage in Any React / Next.js Project</h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          This plugin is 100% portable and can be installed in any other React 18/19 or Next.js app via your workspace or private package:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
{`// 1. Install or link package
import { CookieConsentProvider, CookieConsentBanner, useCookieConsent } from "@peanutsquare/plugin-consent";

// 2. Wrap root layout / App
export default function Layout({ children }) {
  return (
    <CookieConsentProvider>
      {children}
      <CookieConsentBanner excludePaths={["/admin", "/login"]} />
    </CookieConsentProvider>
  );
}

// 3. Gate any third-party script or tracking call
function MyAnalytics() {
  const { consent } = useCookieConsent();
  if (!consent.analytics) return null;
  return <GoogleAnalyticsTracker />;
}`}
        </pre>
      </div>
    </div>
  );
}
