"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { zernioDisconnectAccountAction, zernioSyncAccountsAction } from "@/modules/zernio/zernio-actions";
import { ZERNIO_PLATFORMS } from "@peanutsquare/plugin-zernio/platforms";

type Row = {
  id: string;
  zernioAccountId: string;
  platform: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

type Props = {
  connected: Row[];
  /** Plugin on and an API key present. */
  ready: boolean;
  canConnect: boolean;
};

function accountsForPlatform(connected: Row[], platformKey: string) {
  return connected.filter((c) => c.platform.toLowerCase() === platformKey);
}

export function ZernioAccountsPanel({ connected, ready, canConnect }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, start] = useTransition();

  const connectedMsg = searchParams.get("connected");
  const errMsg = searchParams.get("error");

  return (
    <div className="space-y-8">
      {connectedMsg ? (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-100">
          {connectedMsg === "1" ? "Accounts" : `${connectedMsg} connected. Accounts`} synced from Zernio. Press Refresh if something is missing.
        </p>
      ) : null}
      {errMsg ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errMsg}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending || !ready}
          onClick={() => {
            start(async () => {
              const r = await runWithAdminToast({ success: "Accounts synced from Zernio" }, async () => {
                const out = await zernioSyncAccountsAction();
                if (!out.ok) throw new Error(out.error);
                return out;
              });
              if (!r) return;
              router.refresh();
            });
          }}
        >
          {pending ? "Syncing…" : "Refresh from Zernio"}
        </Button>
        <p className="text-sm text-muted-foreground">
          Powered by the Zernio plugin.{" "}
          <Link href="/admin/zernio" className="font-medium text-foreground underline underline-offset-2">
            Plugin settings
          </Link>
          {" · "}
          <Link href="/admin/social-calendar" className="font-medium text-foreground underline underline-offset-2">
            Social calendar
          </Link>
        </p>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Connect a platform</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ZERNIO_PLATFORMS.map((p) => {
            const rows = accountsForPlatform(connected, p.key);
            const has = rows.length > 0;
            return (
              <div key={p.key} className="rounded-lg border border-border bg-card p-4 shadow-sm">
                <div className="font-medium text-foreground">{p.label}</div>
                <p className="mt-1 text-xs text-muted-foreground">{p.formats}</p>
                {p.note ? <p className="mt-1 text-xs text-muted-foreground/80">{p.note}</p> : null}
                {has ? (
                  <ul className="mt-3 space-y-2 text-sm">
                    {rows.map((r) => (
                      <li key={r.zernioAccountId} className="flex flex-col gap-1 rounded-md bg-muted/50 px-2 py-2">
                        <span className="font-medium text-foreground">{r.displayName ?? r.username ?? r.zernioAccountId}</span>
                        {r.username ? <span className="text-xs text-muted-foreground">@{r.username}</span> : null}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-1 w-fit"
                          disabled={pending}
                          onClick={() => {
                            if (!confirm(`Disconnect ${p.label} account @${r.username ?? r.zernioAccountId}?`)) return;
                            const accountId = r.zernioAccountId;
                            start(async () => {
                              const done = await runWithAdminToast({ success: "Account disconnected" }, async () => {
                                const out = await zernioDisconnectAccountAction(accountId);
                                if (!out.ok) throw new Error(out.error);
                                return out;
                              });
                              if (!done) return;
                              router.refresh();
                            });
                          }}
                        >
                          Disconnect
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Not connected</p>
                )}
                {p.connect === "oauth" && ready && canConnect ? (
                  <Button asChild variant="default" size="sm" className="mt-3 w-full">
                    {/* Plain anchor: the route answers with a redirect to Zernio / Google sign-in. */}
                    <a href={`/api/admin/zernio/connect?platform=${encodeURIComponent(p.key)}`}>
                      {has ? "Connect another" : "Connect"}
                    </a>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" className="mt-3 w-full" disabled>
                    {p.connect === "credentials" ? "Add in Zernio dashboard" : p.connect === "unavailable" ? "Not available yet" : "Turn on the plugin first"}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {connected.length > 0 ? (
        <div>
          <h2 className="mb-2 text-sm font-semibold text-foreground">All connected accounts</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {connected.map((r) => (
              <li key={r.zernioAccountId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <div>
                  <span className="font-medium capitalize text-foreground">{r.platform}</span>
                  <span className="text-muted-foreground"> — {r.displayName ?? r.username ?? r.zernioAccountId}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    if (!confirm("Disconnect this account from Zernio and this CMS?")) return;
                    const accountId = r.zernioAccountId;
                    start(async () => {
                      const done = await runWithAdminToast({ success: "Account disconnected" }, async () => {
                        const out = await zernioDisconnectAccountAction(accountId);
                        if (!out.ok) throw new Error(out.error);
                        return out;
                      });
                      if (!done) return;
                      router.refresh();
                    });
                  }}
                >
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
