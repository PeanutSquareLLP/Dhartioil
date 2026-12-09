import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, CheckCircle2, Code2, Sparkles } from "lucide-react";
import { MetaCapiTestPanel } from "./capi-test-panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default function AdminMetaCapiPage() {
  const pixelId =
    process.env.META_PIXEL_ID?.trim() ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ||
    null;
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim() || null;

  const maskedPixelId = pixelId
    ? `${pixelId.slice(0, 4)}••••${pixelId.slice(-4)}`
    : "";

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
            <h1 className="text-2xl font-semibold tracking-tight">Meta Conversions API (CAPI)</h1>
            <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Active (Standalone)
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-side event dispatcher with automated SHA-256 user data hashing and cookie consent compliance.
          </p>
        </div>
      </div>

      {/* Diagnostics and Dispatcher */}
      <MetaCapiTestPanel
        pixelIdConfigured={Boolean(pixelId)}
        tokenConfigured={Boolean(token)}
        maskedPixelId={maskedPixelId}
      />

      {/* Developer Integration Code */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b pb-3 mb-4">
          <Code2 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Standalone Usage in Any Node.js / React / Next.js Project</h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Extract and run `@peanutsquare/plugin-meta-capi` anywhere in serverless routes, API endpoints, or server actions:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
{`// 1. Install or link package
import { sendMetaCapiEvent, createTrackingEventId } from "@peanutsquare/plugin-meta-capi";

// 2. Dispatch server-side conversion event
export async function handleLeadSubmission(formData, request) {
  const eventId = createTrackingEventId();

  await sendMetaCapiEvent({
    eventName: "Lead",
    eventId,
    eventSourceUrl: request.headers.get("referer"),
    cookieHeader: request.headers.get("cookie"),
    userData: {
      email: formData.email,     // Automatically normalized and hashed with SHA-256
      phone: formData.phone,     // Stripped of non-digits and hashed with SHA-256
      clientIp: request.headers.get("x-forwarded-for"),
      userAgent: request.headers.get("user-agent"),
    },
    customData: {
      form_type: "contact_sales",
      lead_value: 100,
    },
  });

  return { success: true, eventId };
}`}
        </pre>
      </div>
    </div>
  );
}
