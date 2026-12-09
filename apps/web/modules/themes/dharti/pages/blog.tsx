import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedPosts } from "@/modules/post/post.public";
import { DhartiEditorialFooter, DhartiEditorialHeader } from "../chrome-ui";

export const metadata: Metadata = {
  title: "Dharti Journal — Groundnut Oil, Purity & Trade",
  description:
    "Stories from Gondal on Saurashtra groundnut sourcing, double-filtered purity, kitchen traditions, and bulk oil packaging.",
};

export default async function DhartiBlogListingPage() {
  const posts = await getPublishedPosts();

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "#fdf9ee", color: "#3f2314" }}
    >
      <DhartiEditorialHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 pt-24 pb-16 select-text">
        <div className="max-w-3xl">
          <span
            className="inline-block text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full"
            style={{ backgroundColor: "rgba(200, 101, 63, 0.12)", color: "#c8653f" }}
          >
            Stories from Gondal
          </span>
          <h1
            className="text-4xl md:text-5xl mt-4 leading-tight"
            style={{ fontFamily: "Georgia, serif", color: "#3f2314" }}
          >
            The Dharti Journal
          </h1>
          <p className="text-base md:text-lg mt-3 leading-relaxed" style={{ color: "#6b4532" }}>
            Notes on Saurashtra groundnut sourcing, double-filtered purity, kitchen traditions, and
            bulk oil packaging across Gujarat.
          </p>
        </div>

        {posts.length === 0 ? (
          <div
            className="mt-10 rounded-2xl border p-10 text-center"
            style={{ backgroundColor: "#fffaf2", borderColor: "rgba(90, 46, 31, 0.14)" }}
          >
            <p className="text-lg font-medium">No articles published yet.</p>
            <p className="text-sm mt-2" style={{ color: "#6b4532" }}>
              Create and publish your first post from{" "}
              <Link href="/admin/posts" className="underline font-semibold" style={{ color: "#c8653f" }}>
                CMS Admin → Posts
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group rounded-2xl border p-6 flex flex-col justify-between transition hover:shadow-md"
                style={{
                  backgroundColor: "#fffaf2",
                  borderColor: "rgba(90, 46, 31, 0.12)",
                }}
              >
                <div>
                  {post.featuredImageUrl ? (
                    <img
                      src={post.featuredImageUrl}
                      alt={post.title}
                      className="w-full h-44 object-cover rounded-xl mb-4"
                    />
                  ) : null}
                  <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
                    {post.postCategories?.map(({ category }) => (
                      <span
                        key={category.id}
                        className="px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: "rgba(200, 101, 63, 0.12)",
                          color: "#c8653f",
                        }}
                      >
                        {category.name}
                      </span>
                    ))}
                  </div>
                  <h2
                    className="text-xl mt-3 leading-snug group-hover:underline"
                    style={{ fontFamily: "Georgia, serif", color: "#3f2314" }}
                  >
                    {post.title}
                  </h2>
                  {post.excerpt ? (
                    <p className="text-sm mt-2 line-clamp-3 leading-relaxed" style={{ color: "#6b4532" }}>
                      {post.excerpt}
                    </p>
                  ) : null}
                </div>
                <span className="text-sm font-semibold mt-5 inline-block" style={{ color: "#c8653f" }}>
                  Read article →
                </span>
              </Link>
            ))}
          </div>
        )}
      </main>

      <DhartiEditorialFooter />
    </div>
  );
}
