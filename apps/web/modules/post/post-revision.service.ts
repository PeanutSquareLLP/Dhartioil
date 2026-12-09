import { prisma, PostRevisionKind, type Prisma } from "@repo/db";

const MANUAL_REVISION_CAP = 50;

export type PostRevisionListItem = {
  id: string;
  kind: PostRevisionKind;
  title: string;
  excerpt: string | null;
  contentHtml: string | null;
  contentJson: Prisma.JsonValue | null;
  createdAt: Date;
};

export async function listPostRevisions(postId: string, limit = 40): Promise<PostRevisionListItem[]> {
  return prisma.postRevision.findMany({
    where: { postId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      kind: true,
      title: true,
      excerpt: true,
      contentHtml: true,
      contentJson: true,
      createdAt: true,
    },
  });
}

export async function listPostRevisionsSafe(postId: string, limit = 40): Promise<PostRevisionListItem[]> {
  try {
    return await listPostRevisions(postId, limit);
  } catch {
    return [];
  }
}

export async function getPostRevision(postId: string, revisionId: string) {
  return prisma.postRevision.findFirst({
    where: { id: revisionId, postId },
  });
}

export async function upsertAutosaveRevision(input: {
  postId: string;
  userId: string;
  title: string;
  excerpt: string | null | undefined;
  contentHtml: string | null | undefined;
  contentJson: Prisma.InputJsonValue | undefined;
}) {
  const userExists = await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } });
  const finalUserId = userExists ? input.userId : null;

  await prisma.postRevision.deleteMany({
    where: {
      postId: input.postId,
      createdById: input.userId,
      kind: PostRevisionKind.AUTOSAVE,
    },
  });
  await prisma.postRevision.create({
    data: {
      postId: input.postId,
      kind: PostRevisionKind.AUTOSAVE,
      createdById: finalUserId,
      title: input.title,
      excerpt: input.excerpt ?? null,
      contentHtml: input.contentHtml ?? null,
      contentJson: input.contentJson,
    },
  });
}

export async function appendManualRevision(input: {
  postId: string;
  userId: string | null | undefined;
  title: string;
  excerpt: string | null | undefined;
  contentHtml: string | null | undefined;
  contentJson: Prisma.InputJsonValue | undefined;
}) {
  const userExists = input.userId ? await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } }) : null;
  const finalUserId = userExists ? input.userId : null;

  await prisma.postRevision.create({
    data: {
      postId: input.postId,
      kind: PostRevisionKind.MANUAL,
      createdById: finalUserId,
      title: input.title,
      excerpt: input.excerpt ?? null,
      contentHtml: input.contentHtml ?? null,
      contentJson: input.contentJson,
    },
  });
  await pruneManualRevisions(input.postId);
}

async function pruneManualRevisions(postId: string) {
  const extras = await prisma.postRevision.findMany({
    where: { postId, kind: PostRevisionKind.MANUAL },
    orderBy: { createdAt: "desc" },
    skip: MANUAL_REVISION_CAP,
    select: { id: true },
  });
  if (extras.length === 0) return;
  await prisma.postRevision.deleteMany({
    where: { id: { in: extras.map((e) => e.id) } },
  });
}
