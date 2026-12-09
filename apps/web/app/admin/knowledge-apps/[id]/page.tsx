import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { AdminServerForm } from "@/components/admin-server-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteKnowledgeAppAction,
  updateKnowledgeAppAction,
} from "@/modules/knowledge/knowledge-taxonomy.actions";
import {
  collectKnowledgeAppDescendantIds,
  getKnowledgeAppById,
  listKnowledgeAppsWithMeta,
} from "@/modules/knowledge/knowledge-taxonomy.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditKnowledgeAppPage(props: Props) {
  await requireAdmin();
  const { id } = await props.params;
  const row = await getKnowledgeAppById(id);
  if (!row) notFound();

  const all = await listKnowledgeAppsWithMeta();
  const blocked = await collectKnowledgeAppDescendantIds(id);
  const parentOptions = all.filter((c) => !blocked.has(c.id));

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/knowledge-apps" label="Back to Knowledge Apps" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit knowledge app</h1>
        <p className="text-sm text-muted-foreground">{row.name}</p>
      </div>
      <AdminServerForm
        action={updateKnowledgeAppAction.bind(null, id)}
        successToast="App saved"
        className="space-y-4 rounded-md border border-border/60 bg-card p-4"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={row.name} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug</Label>
          <Input id="slug" name="slug" defaultValue={row.slug} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="icon">Icon path</Label>
          <Input id="icon" name="icon" defaultValue={row.icon ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={3} defaultValue={row.description ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="parentId">Parent</Label>
          <select
            id="parentId"
            name="parentId"
            className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            defaultValue={row.parentId ?? ""}
          >
            <option value="">None</option>
            {parentOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/knowledge-apps">Cancel</Link>
          </Button>
        </div>
      </AdminServerForm>
      <AdminServerForm
        action={deleteKnowledgeAppAction.bind(null, id)}
        successToast="App deleted"
        className="rounded-md border border-destructive/30 bg-card p-4"
      >
        <p className="mb-2 text-sm text-muted-foreground">
          Deleting removes this app from articles (links only). Child apps must be removed first.
        </p>
        <Button type="submit" variant="destructive">
          Delete app
        </Button>
      </AdminServerForm>
    </div>
  );
}
