import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { CategoryMutationForm } from "@/modules/taxonomy/category-mutation-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deleteCategoryAction,
  updateCategoryAction,
} from "@/modules/taxonomy/taxonomy.actions";
import {
  collectDescendantIdsIncludingSelf,
  getCategoryById,
  listCategoriesWithMeta,
} from "@/modules/taxonomy/taxonomy.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditCategoryPage(props: Props) {
  await requireAdmin();
  const { id } = await props.params;
  const row = await getCategoryById(id);
  if (!row) notFound();

  const all = await listCategoriesWithMeta();
  const blocked = await collectDescendantIdsIncludingSelf(id);
  const parentOptions = all.filter((c) => !blocked.has(c.id));

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/categories" label="Back to Categories" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit category</h1>
        <p className="text-sm text-muted-foreground">{row.name}</p>
      </div>
      <CategoryMutationForm
        action={updateCategoryAction.bind(null, id)}
        successToast="Category saved"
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
            <Link href="/admin/categories">Cancel</Link>
          </Button>
        </div>
      </CategoryMutationForm>
      <CategoryMutationForm
        action={deleteCategoryAction.bind(null, id)}
        successToast="Category deleted"
        className="rounded-md border border-destructive/30 bg-card p-4"
      >
        <p className="mb-2 text-sm text-muted-foreground">
          Deleting removes this category from posts (links only). Subcategories must be removed first.
        </p>
        <Button type="submit" variant="destructive">
          Delete category
        </Button>
      </CategoryMutationForm>
    </div>
  );
}
