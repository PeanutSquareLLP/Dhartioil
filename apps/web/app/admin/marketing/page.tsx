import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, CheckCircle2, Code2, TrendingUp } from "lucide-react";
import { MarketingTestPanel } from "./marketing-test-panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default function AdminMarketingPage() {
  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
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
            <h1 className="text-2xl font-semibold tracking-tight">Marketing First-Party Tracker</h1>
            <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Active (Standalone)
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            First-party campaign attribution (UTM parameters), client analytics event logger, and consent-gated tag dispatching.
          </p>
        </div>
      </div>

      {/* Live Interactive Test Panel */}
      <MarketingTestPanel />

      {/* Developer Integration Code */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b pb-3 mb-4">
          <Code2 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Standalone Usage in Any React / Next.js Project</h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Extract and drop `@peanutsquare/plugin-marketing` into any React or Next.js app:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
{`// 1. In your root layout: automatically capture landing UTMs
import { MarketingTracker } from "@peanutsquare/plugin-marketing";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <MarketingTracker captureUtm={true} />
        {children}
      </body>
    </html>
  );
}

// 2. In any client component / button: fire consent-safe conversion events
import { trackMarketingEvent, getStoredUtmParams } from "@peanutsquare/plugin-marketing";

function BuyButton() {
  const handleClick = () => {
    const utm = getStoredUtmParams();
    trackMarketingEvent({
      metaEvent: "Purchase",
      gaEvent: "purchase",
      params: { value: 49.99, currency: "USD", campaign: utm?.utm_campaign },
    });
  };
  return <button onClick={handleClick}>Purchase</button>;
}`}
        </pre>
      </div>
    </div>
  );
}
