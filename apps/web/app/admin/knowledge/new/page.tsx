import { AdminBackLink } from "@/components/admin-back-link";
import { requireAdmin } from "@/lib/require-admin";
import { KnowledgeForm } from "@/modules/knowledge/knowledge-form";
import { listKnowledgeTaxonomyOptions } from "@/modules/knowledge/knowledge.service";

export default async function NewKnowledgeArticlePage() {
  await requireAdmin();
  const { apps, sections } = await listKnowledgeTaxonomyOptions();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <AdminBackLink href="/admin/knowledge" label="Back to Knowledge" />
        <h1 className="text-2xl font-semibold tracking-tight">New knowledge article</h1>
      </div>
      <KnowledgeForm apps={apps} sections={sections} />
    </div>
  );
}
