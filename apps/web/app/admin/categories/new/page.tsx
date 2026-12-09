import Link from "next/link";
import { AdminBackLink } from "@/components/admin-back-link";
import { CategoryMutationForm } from "@/modules/taxonomy/category-mutation-form";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCategoryAction } from "@/modules/taxonomy/taxonomy.actions";
import { listCategoriesWithMeta } from "@/modules/taxonomy/taxonomy.service";

export default async function NewCategoryPage() {
  await requireAdmin();
  const parents = await listCategoriesWithMeta();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/categories" label="Back to Categories" />
        <h1 className="text-2xl font-semibold tracking-tight">New category</h1>
      </div>
      <CategoryMutationForm
        action={createCategoryAction}
        successToast="Category created"
        refreshOnRedirect={false}
        className="space-y-4 rounded-md border border-border/60 bg-card p-4"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required placeholder="e.g. Product updates" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug (optional)</Label>
          <Input id="slug" name="slug" placeholder="auto from name if empty" />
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
            <Link href="/admin/categories">Cancel</Link>
          </Button>
        </div>
      </CategoryMutationForm>
    </div>
  );
}
