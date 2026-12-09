import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { TestimonialForm } from "@/modules/testimonial/testimonial-form";

type Props = { params: Promise<{ id: string }> };

export default async function EditTestimonialPage(props: Props) {
  const { id } = await props.params;
  const row = await prisma.testimonial.findUnique({ where: { id } });
  if (!row) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/testimonials" label="Back to Testimonials" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit testimonial</h1>
        <p className="text-sm text-muted-foreground">{row.author}</p>
      </div>
      <TestimonialForm
        defaultValues={{
          id: row.id,
          quote: row.quote,
          author: row.author,
          role: row.role ?? "",
          company: row.company ?? "",
          sortOrder: row.sortOrder,
          status: row.status,
          seo: (row.seo as Record<string, unknown> | null) ?? {},
          ai: (row.ai as Record<string, unknown> | null) ?? {},
          schema: (row.schema as Record<string, unknown> | null) ?? {},
        }}
      />
    </div>
  );
}
