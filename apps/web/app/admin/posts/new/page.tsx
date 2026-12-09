import { AdminBackLink } from "@/components/admin-back-link";
import { PostForm } from "@/modules/post/post-form";
import { listCategoriesForAdmin, listPopularTags } from "@/modules/post/post.service";

export default async function NewPostPage() {
  const [categories, popularTags] = await Promise.all([listCategoriesForAdmin(), listPopularTags()]);

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/posts" label="Back to Posts" />
        <h1 className="text-2xl font-semibold tracking-tight">New post</h1>
        <p className="text-sm text-muted-foreground">Draft saves to the database; publish when ready.</p>
      </div>
      <PostForm categories={categories} popularTags={popularTags} />
    </div>
  );
}
