import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { AdminBackLink } from "@/components/admin-back-link";
import { PostForm } from "@/modules/post/post-form";
import { listPostRevisionsSafe } from "@/modules/post/post-revision.service";
import { listCategoriesForAdmin, listPopularTags } from "@/modules/post/post.service";

type Props = { params: Promise<{ id: string }> };

export default async function EditPostPage(props: Props) {
  const { id } = await props.params;
  const [post, categories, popularTags, initialRevisions] = await Promise.all([
    prisma.post.findUnique({
      where: { id },
      include: {
        postCategories: true,
        postTags: { include: { tag: true } },
      },
    }),
    listCategoriesForAdmin(),
    listPopularTags(),
    listPostRevisionsSafe(id),
  ]);

  if (!post) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/posts" label="Back to Posts" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit post</h1>
      </div>
      <PostForm
        key={`${post.id}-${post.updatedAt.toISOString()}`}
        categories={categories}
        popularTags={popularTags}
        initialRevisions={initialRevisions}
        defaultValues={{
          id: post.id,
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt ?? "",
          contentHtml: post.contentHtml ?? "<p></p>",
          contentJson: post.contentJson ?? undefined,
          status: post.status,
          scheduledPublishAt: post.scheduledPublishAt,
          isSticky: post.isSticky,
          passwordProtected: Boolean(post.visibilityPasswordHash),
          categoryIds: post.postCategories.map((pc) => pc.categoryId),
          tags: post.postTags.map((pt) => pt.tag.name),
          featuredImageUrl: post.featuredImageUrl ?? "",
          schema: post.schema ?? undefined,
          seo: (post.seo as Record<string, unknown> | null) ?? {},
        }}
      />
    </div>
  );
}
