import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@repo/db";
import { getZernioApiKeySource, loadZernioSettings } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { ZernioAccountsPanel } from "@/modules/zernio/components/zernio-accounts-panel";

export const dynamic = "force-dynamic";

export default async function AdminAccountsPage() {
  const ctx = await getUserPermissionContext();
  const [connected, settings, keySource] = await Promise.all([
    prisma.zernioSocialAccount.findMany({
      where: { disconnectedAt: null },
      orderBy: { connectedAt: "desc" },
      select: { id: true, zernioAccountId: true, platform: true, username: true, displayName: true, avatarUrl: true },
    }),
    loadZernioSettings(),
    getZernioApiKeySource(),
  ]);
  const ready = settings.enabled && keySource !== null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Social channels</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect Google Business Profile, Instagram, LinkedIn, Facebook, YouTube and every other channel Zernio supports. Sign-in happens on the
          channel&apos;s own page; this CMS never sees your passwords.
        </p>
      </div>
      {!ready ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {!settings.enabled ? "The Zernio plugin is off." : "No Zernio API key yet."}{" "}
          <Link href="/admin/zernio" className="font-medium underline">
            Open plugin settings
          </Link>{" "}
          to {!settings.enabled ? "turn it on" : "add the key"}.
        </p>
      ) : null}
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <ZernioAccountsPanel
          connected={connected}
          ready={ready}
          canConnect={!!ctx && contextHasPermission(ctx, "social_accounts", "create")}
        />
      </Suspense>
    </div>
  );
}
