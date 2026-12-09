import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { ClientForm } from "@/modules/client/client-form";

type Props = { params: Promise<{ id: string }> };

export default async function EditClientPage(props: Props) {
  const { id } = await props.params;
  const row = await prisma.client.findUnique({ where: { id } });
  if (!row) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/clients" label="Back to Clients" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit client</h1>
        <p className="text-sm text-muted-foreground">{row.name}</p>
      </div>
      <ClientForm
        defaultValues={{
          id: row.id,
          name: row.name,
          slug: row.slug,
          logoUrl: row.logoUrl ?? "",
          website: row.website ?? "",
          status: row.status,
          seo: (row.seo as Record<string, unknown> | null) ?? {},
          ai: (row.ai as Record<string, unknown> | null) ?? {},
          schema: (row.schema as Record<string, unknown> | null) ?? {},
        }}
      />
    </div>
  );
}
