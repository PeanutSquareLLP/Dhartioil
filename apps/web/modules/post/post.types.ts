import type { Post } from "@repo/db";
import type { SeoDocument } from "@repo/seo-workbench";

export type AdminPostListItem = Pick<Post, "id" | "title" | "slug" | "status" | "updatedAt" | "publishedAt">;

export type PostSeo = SeoDocument;

export type PostAi = {
  aeo?: {
    score: number;
    hints: string[];
  };
  geo?: {
    score: number;
    hints: string[];
  };
};
