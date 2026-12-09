import { requireAdmin } from "@/lib/require-admin";
import { CategoriesTable } from "@/modules/taxonomy/categories-table";
import { listCategoriesWithMeta } from "@/modules/taxonomy/taxonomy.service";

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const rows = await listCategoriesWithMeta();

  return <CategoriesTable rows={rows} />;
}
