"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma, PublishStatus } from "@repo/db";
import { postViewCookieName, signPostViewToken, verifyPostViewToken } from "@/lib/post-view-cookie";
import { revalidateTags } from "@/lib/revalidate";

export async function unlockBlogPostWithPassword(input: { slug: string; password: string }) {
  const slug = input.slug.trim();
  const password = input.password;
  if (!slug || !password) {
    return { ok: false as const, error: "Enter the password." };
  }

  const post = await prisma.post.findFirst({
    where: { slug, status: PublishStatus.PUBLISHED },
    select: { id: true, slug: true, visibilityPasswordHash: true },
  });

  if (!post?.visibilityPasswordHash) {
    return { ok: false as const, error: "This post is not password protected." };
  }

  const ok = await bcrypt.compare(password, post.visibilityPasswordHash);
  if (!ok) {
    return { ok: false as const, error: "Incorrect password." };
  }

  const token = signPostViewToken(post.id);
  const jar = await cookies();
  jar.set(postViewCookieName(post.id), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidateTags([`post:${post.slug}`]);
  return { ok: true as const };
}

export async function canViewPasswordProtectedPost(postId: string): Promise<boolean> {
  const jar = await cookies();
  const raw = jar.get(postViewCookieName(postId))?.value;
  return verifyPostViewToken(raw, postId);
}
