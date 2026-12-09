import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { ServiceForm } from "@/modules/service/service-form";

type Props = { params: Promise<{ id: string }> };

export default async function EditServicePage(props: Props) {
  const { id } = await props.params;
  const row = await prisma.service.findUnique({ where: { id } });
  if (!row) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/services" label="Back to Services" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit service</h1>
        <p className="text-sm text-muted-foreground">{row.title}</p>
      </div>
      <ServiceForm
        defaultValues={{
          id: row.id,
          title: row.title,
          slug: row.slug,
          summary: row.summary ?? "",
          contentHtml: row.contentHtml ?? "",
          status: row.status,
          seo: (row.seo as Record<string, unknown> | null) ?? {},
          ai: (row.ai as Record<string, unknown> | null) ?? {},
          schema: (row.schema as Record<string, unknown> | null) ?? {},
        }}
      />
    </div>
  );
}
