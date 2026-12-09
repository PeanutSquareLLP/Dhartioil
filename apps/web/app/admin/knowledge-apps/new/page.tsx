import Link from "next/link";
import { AdminBackLink } from "@/components/admin-back-link";
import { AdminServerForm } from "@/components/admin-server-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createKnowledgeAppAction } from "@/modules/knowledge/knowledge-taxonomy.actions";
import { listKnowledgeAppsWithMeta } from "@/modules/knowledge/knowledge-taxonomy.service";

export default async function NewKnowledgeAppPage() {
  await requireAdmin();
  const parents = await listKnowledgeAppsWithMeta();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/knowledge-apps" label="Back to Knowledge Apps" />
        <h1 className="text-2xl font-semibold tracking-tight">New knowledge app</h1>
      </div>
      <AdminServerForm
        action={createKnowledgeAppAction}
        successToast="App created"
        className="space-y-4 rounded-md border border-border/60 bg-card p-4"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required placeholder="e.g. CRM" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug (optional)</Label>
          <Input id="slug" name="slug" placeholder="auto from name if empty" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="icon">Icon path</Label>
          <Input id="icon" name="icon" placeholder="/sas/knowledge-icons/CRM.svg" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={3} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="parentId">Parent</Label>
          <select
            id="parentId"
            name="parentId"
            className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            defaultValue=""
          >
            <option value="">None</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit">Create</Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/knowledge-apps">Cancel</Link>
          </Button>
        </div>
      </AdminServerForm>
    </div>
  );
}
