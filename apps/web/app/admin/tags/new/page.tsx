import Link from "next/link";
import { AdminBackLink } from "@/components/admin-back-link";
import { AdminServerForm } from "@/components/admin-server-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTagAction } from "@/modules/taxonomy/taxonomy.actions";

export default async function NewTagPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/tags" label="Back to Tags" />
        <h1 className="text-2xl font-semibold tracking-tight">New tag</h1>
      </div>
      <AdminServerForm action={createTagAction} successToast="Tag created" className="space-y-4 rounded-md border border-border/60 bg-card p-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required placeholder="e.g. Product launch" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug (optional)</Label>
          <Input id="slug" name="slug" placeholder="auto from name if empty" />
        </div>
        <div className="flex gap-2">
          <Button type="submit">Create</Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/tags">Cancel</Link>
          </Button>
        </div>
      </AdminServerForm>
    </div>
  );
}
