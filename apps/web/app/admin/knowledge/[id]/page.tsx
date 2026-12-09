import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { requireAdmin } from "@/lib/require-admin";
import { KnowledgeForm } from "@/modules/knowledge/knowledge-form";
import { getKnowledgeArticleById, listKnowledgeTaxonomyOptions } from "@/modules/knowledge/knowledge.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditKnowledgeArticlePage(props: Props) {
  await requireAdmin();
  const { id } = await props.params;
  const [{ apps, sections }, article] = await Promise.all([
    listKnowledgeTaxonomyOptions(),
    getKnowledgeArticleById(id),
  ]);
  if (!article) notFound();

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/knowledge" label="Back to Knowledge" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit knowledge article</h1>
        <p className="text-sm text-muted-foreground">{article.title}</p>
      </div>
      <KnowledgeForm
        key={`${article.id}-${article.updatedAt.toISOString()}`}
        apps={apps}
        sections={sections}
        defaultValues={{
          id: article.id,
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt ?? "",
          contentHtml: article.contentHtml ?? "<p></p>",
          contentJson: article.contentJson ?? undefined,
          status: article.status,
          featuredImageUrl: article.featuredImageUrl ?? "",
          appIds: article.apps.map((a) => a.appId),
          sectionIds: article.sections.map((s) => s.sectionId),
          primaryAppId: article.primaryAppId,
          primarySectionId: article.primarySectionId,
          seo: (article.seo as Record<string, unknown> | null) ?? {},
          schema: article.schema ?? undefined,
        }}
      />
    </div>
  );
}
