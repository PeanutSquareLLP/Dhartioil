import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { AdminServerForm } from "@/components/admin-server-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteTagAction, updateTagAction } from "@/modules/taxonomy/taxonomy.actions";
import { getTagById } from "@/modules/taxonomy/taxonomy.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditTagPage(props: Props) {
  await requireAdmin();
  const { id } = await props.params;
  const row = await getTagById(id);
  if (!row) notFound();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/tags" label="Back to Tags" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit tag</h1>
        <p className="text-sm text-muted-foreground">{row.name}</p>
      </div>
      <AdminServerForm
        action={updateTagAction.bind(null, id)}
        successToast="Tag saved"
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
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/tags">Cancel</Link>
          </Button>
        </div>
      </AdminServerForm>
      <AdminServerForm
        action={deleteTagAction.bind(null, id)}
        successToast="Tag deleted"
        className="rounded-md border border-destructive/30 bg-card p-4"
      >
        <p className="mb-2 text-sm text-muted-foreground">Deleting removes this tag from all posts (link rows only).</p>
        <Button type="submit" variant="destructive">
          Delete tag
        </Button>
      </AdminServerForm>
    </div>
  );
}
