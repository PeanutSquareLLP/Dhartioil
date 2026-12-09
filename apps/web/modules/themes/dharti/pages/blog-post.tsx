import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";
import { BlogPostPasswordGate } from "@/modules/post/blog-post-password-gate";
import { canViewPasswordProtectedPost } from "@/modules/post/post-blog-password.actions";
import { getPublishedPostBySlug } from "@/modules/post/post.public";
import { DhartiEditorialFooter, DhartiEditorialHeader } from "../chrome-ui";

interface BlogPostPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) return { title: "Article Not Found" };
  return {
    title: post.title,
    description: post.visibilityPasswordHash ? undefined : (post.excerpt ?? undefined),
  };
}

export default async function DhartiBlogDetailPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const locked =
    Boolean(post.visibilityPasswordHash) && !(await canViewPasswordProtectedPost(post.id));

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "#fdf9ee", color: "#3f2314" }}
    >
      <DhartiEditorialHeader />

      {locked ? (
        <main className="flex-1 w-full pt-24 pb-16 select-text">
          <BlogPostPasswordGate slug={post.slug} title={post.title} />
        </main>
      ) : (
        <main className="flex-1 max-w-3xl w-full mx-auto px-5 pt-24 pb-16 select-text">
        <Link href="/blog" className="text-sm font-medium hover:underline" style={{ color: "#c8653f" }}>
          ← Back to all articles
        </Link>

        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
          {post.postCategories?.map(({ category }) => (
            <span
              key={category.id}
              className="px-2.5 py-1 rounded-full"
              style={{ backgroundColor: "rgba(200, 101, 63, 0.12)", color: "#c8653f" }}
            >
              {category.name}
            </span>
          ))}
        </div>

        <h1
          className="text-3xl md:text-5xl mt-4 leading-tight"
          style={{ fontFamily: "Georgia, serif", color: "#3f2314" }}
        >
          {post.title}
        </h1>

        <div className="flex flex-wrap items-center gap-4 mt-4 text-sm" style={{ color: "#8a624c" }}>
          {post.author?.name ? <span>By {post.author.name}</span> : null}
          {post.publishedAt ? (
            <span>
              {new Date(post.publishedAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          ) : null}
        </div>

        {post.featuredImageUrl ? (
          <img
            src={post.featuredImageUrl}
            alt={post.title}
            className="w-full max-h-[420px] object-cover rounded-2xl mt-8 border"
            style={{ borderColor: "rgba(90, 46, 31, 0.12)" }}
          />
        ) : null}

          <article
            className="mt-8 space-y-5 text-base md:text-lg leading-relaxed [&_h2]:text-2xl [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_a]:underline [&_a]:text-[#c8653f]"
            dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(post.contentHtml || "") }}
          />
        </main>
      )}

      <DhartiEditorialFooter />
    </div>
  );
}
