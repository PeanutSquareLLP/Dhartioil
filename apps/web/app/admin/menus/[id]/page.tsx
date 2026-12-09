import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { MenuForm } from "@/modules/menu/menu-form";
import { serializeMenuItems } from "@/modules/menu/menu.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditMenuPage(props: Props) {
  const { id } = await props.params;
  const row = await prisma.menu.findUnique({ where: { id } });
  if (!row) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/menus" label="Back to Menus" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit menu</h1>
        <p className="text-sm text-muted-foreground">{row.name}</p>
      </div>
      <MenuForm
        defaultValues={{
          id: row.id,
          name: row.name,
          slug: row.slug,
          items: serializeMenuItems(row.items),
          status: row.status,
        }}
      />
    </div>
  );
}
