import Link from "next/link";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { createApiKeyAction } from "@/modules/api-keys/api-key.actions";
import { listApiKeys } from "@/modules/api-keys/api-key.service";
import { CopyableField } from "@/modules/api-keys/copyable-field";
import { getContentApiBaseUrl } from "@/modules/api-keys/content-api-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function statusBadge(row: { revokedAt: Date | null; expiresAt: Date | null }) {
  if (row.revokedAt) return <Badge variant="secondary">Revoked</Badge>;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) {
    return <Badge variant="secondary">Expired</Badge>;
  }
  return <Badge variant="outline">Active</Badge>;
}

export default async function AdminApiKeysPage() {
  await requireAdmin();
  const rows = await listApiKeys();
  const apiBaseUrl = getContentApiBaseUrl();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">API keys</h1>
        <p className="text-sm text-muted-foreground">
          Issue keys for the external Content API. Plaintext keys are shown once at creation. Partner guide:{" "}
          <code className="text-xs">docs/content-api.md</code>.
        </p>
      </div>

      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Content API</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Send <code className="text-[11px]">Authorization: Bearer &lt;api_key&gt;</code> to this base URL.
          </p>
        </div>
        <CopyableField label="API base URL" value={apiBaseUrl} />
      </div>

      <div className="rounded-xl border bg-card p-6">
        <h2 className="text-sm font-semibold">Create key</h2>
        <form action={createApiKeyAction} className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required placeholder="Content engine production" maxLength={200} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expiresAt">Expires (optional)</Label>
            <Input id="expiresAt" name="expiresAt" type="datetime-local" />
          </div>
          <Button type="submit">Create API key</Button>
        </form>
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Prefix</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Requests</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{r.keyPrefix}…</TableCell>
                <TableCell>{statusBadge(r)}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {r.lastUsedAt ? r.lastUsedAt.toLocaleString() : "—"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{r.createdAt.toLocaleString()}</TableCell>
                <TableCell className="text-right tabular-nums">{r._count.requestLogs}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/admin/api-keys/${r.id}`}>View</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  No API keys yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
