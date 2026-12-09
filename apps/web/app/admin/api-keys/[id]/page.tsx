import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { requireAdmin } from "@/lib/require-admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { revokeApiKeyAction } from "@/modules/api-keys/api-key.actions";
import { ApiKeyRevealBanner } from "@/modules/api-keys/api-key-reveal-banner";
import { resolveApiKeyReveal } from "@/modules/api-keys/api-key-reveal";
import { getApiKeyById, listApiRequestLogs } from "@/modules/api-keys/api-key.service";
import { CopyableField } from "@/modules/api-keys/copyable-field";
import { getContentApiBaseUrl } from "@/modules/api-keys/content-api-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Props = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ page?: string; reveal?: string }>;
};

function statusBadge(row: { revokedAt: Date | null; expiresAt: Date | null }) {
  if (row.revokedAt) return <Badge variant="secondary">Revoked</Badge>;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) {
    return <Badge variant="secondary">Expired</Badge>;
  }
  return <Badge variant="outline">Active</Badge>;
}

export default async function AdminApiKeyDetailPage(props: Props) {
  await requireAdmin();
  const { id } = await props.params;
  const sp = (await props.searchParams) ?? {};
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const revealToken = typeof sp.reveal === "string" ? sp.reveal : null;

  const key = await getApiKeyById(id);
  if (!key) notFound();

  const showReveal = await resolveApiKeyReveal({ keyId: key.id, revealToken });
  const apiBaseUrl = getContentApiBaseUrl();

  const logs = await listApiRequestLogs(id, { page, limit: 50 });
  const totalPages = Math.max(1, Math.ceil(logs.total / logs.limit));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminBackLink href="/admin/api-keys" label="Back to API Keys" />
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{key.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {statusBadge(key)}
            <span className="font-mono text-xs">{key.keyPrefix}…</span>
            <span>Created {key.createdAt.toLocaleString()}</span>
            {key.lastUsedAt ? <span>Last used {key.lastUsedAt.toLocaleString()}</span> : null}
            {key.expiresAt ? <span>Expires {key.expiresAt.toLocaleString()}</span> : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Created by {key.createdBy.name || key.createdBy.email}
          </p>
        </div>
        {!key.revokedAt ? (
          <form action={revokeApiKeyAction.bind(null, id)}>
            <Button type="submit" variant="destructive">
              Revoke key
            </Button>
          </form>
        ) : null}
      </div>

      <div className="rounded-xl border bg-card p-4">
        <CopyableField label="API base URL" value={apiBaseUrl} />
      </div>

      {showReveal ? <ApiKeyRevealBanner plaintext={showReveal} keyId={key.id} apiBaseUrl={apiBaseUrl} /> : null}

      <div className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Request logs</h2>
          <p className="text-xs text-muted-foreground">
            {logs.total} request{logs.total === 1 ? "" : "s"} — page {logs.page} of {totalPages}
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Path</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>IP</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>User-Agent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.items.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {log.createdAt.toLocaleString()}
                </TableCell>
                <TableCell className="font-mono text-xs">{log.method}</TableCell>
                <TableCell className="max-w-[280px] truncate font-mono text-xs" title={log.path}>
                  {log.path}
                </TableCell>
                <TableCell className="tabular-nums text-xs">{log.statusCode}</TableCell>
                <TableCell className="font-mono text-xs">{log.ip}</TableCell>
                <TableCell className="tabular-nums text-xs text-muted-foreground">
                  {log.durationMs != null ? `${log.durationMs}ms` : "—"}
                </TableCell>
                <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground" title={log.userAgent ?? ""}>
                  {log.userAgent || "—"}
                </TableCell>
              </TableRow>
            ))}
            {logs.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  No requests logged yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {totalPages > 1 ? (
          <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
            {page > 1 ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/api-keys/${id}?page=${page - 1}`}>Previous</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/api-keys/${id}?page=${page + 1}`}>Next</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
