import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { CaseStudyForm } from "@/modules/case-study/case-study-form";

type Props = { params: Promise<{ id: string }> };

export default async function EditCaseStudyPage(props: Props) {
  const { id } = await props.params;
  const row = await prisma.caseStudy.findUnique({ where: { id } });
  if (!row) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/case-studies" label="Back to Case Studies" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit case study</h1>
        <p className="text-sm text-muted-foreground">{row.title}</p>
      </div>
      <CaseStudyForm
        defaultValues={{
          id: row.id,
          title: row.title,
          slug: row.slug,
          excerpt: row.excerpt ?? "",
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
