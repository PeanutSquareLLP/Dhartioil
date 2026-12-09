import type { MediaAsset, Prisma } from "./generated/prisma-client";
import { prisma } from "./index";

export type MediaAssetRow = MediaAsset;

function buildWhereClause(params: {
  search?: string;
  year?: string;
  month?: string;
  day?: string;
}): Prisma.MediaAssetWhereInput {
  const { search, year, month, day } = params;
  const conditions: Prisma.MediaAssetWhereInput[] = [];

  const q = search?.trim();
  if (q) {
    conditions.push({
      OR: [
        { originalName: { contains: q } },
        { url: { contains: q } },
      ],
    });
  }

  if (year && month && day) {
    conditions.push({ url: { startsWith: `/uploads/${year}/${month}/${day}/` } });
  } else if (year && month) {
    conditions.push({ url: { startsWith: `/uploads/${year}/${month}/` } });
  } else if (year) {
    conditions.push({ url: { startsWith: `/uploads/${year}/` } });
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0]!;
  return { AND: conditions };
}

export async function listMediaAssets(params: {
  skip: number;
  take: number;
  search?: string;
  year?: string;
  month?: string;
  day?: string;
}): Promise<MediaAssetRow[]> {
  const where = buildWhereClause(params);
  return prisma.mediaAsset.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: params.skip,
    take: params.take,
  });
}

export async function countMediaAssets(params: {
  search?: string;
  year?: string;
  month?: string;
  day?: string;
}): Promise<number> {
  const where = buildWhereClause(params);
  return prisma.mediaAsset.count({ where });
}

export async function insertMediaAsset(data: {
  id: string;
  url: string;
  mime: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  originalName: string;
  alt?: string;
  title?: string;
  uploadedById?: string | null;
}): Promise<MediaAssetRow> {
  let uploadedById = data.uploadedById?.trim() || null;
  if (uploadedById) {
    const u = await prisma.user.findUnique({ where: { id: uploadedById }, select: { id: true } });
    if (!u) uploadedById = null;
  }
  return prisma.mediaAsset.create({
    data: {
      id: data.id,
      url: data.url,
      mime: data.mime,
      sizeBytes: data.sizeBytes,
      width: data.width ?? null,
      height: data.height ?? null,
      originalName: data.originalName,
      alt: data.alt ?? "",
      title: data.title ?? "",
      uploadedById,
    },
  });
}

export async function getMediaAssetById(id: string): Promise<MediaAssetRow | null> {
  return prisma.mediaAsset.findUnique({ where: { id } });
}

/** Exact URL match (same string as stored on `MediaAsset.url`, e.g. `/uploads/…`). */
export async function getMediaAssetByUrl(url: string): Promise<MediaAssetRow | null> {
  const u = url.trim();
  if (!u) return null;
  return prisma.mediaAsset.findFirst({ where: { url: u } });
}

export async function updateMediaAssetMeta(
  id: string,
  patch: { alt?: string; title?: string },
): Promise<MediaAssetRow | null> {
  const cur = await getMediaAssetById(id);
  if (!cur) return null;
  return prisma.mediaAsset.update({
    where: { id },
    data: {
      alt: patch.alt !== undefined ? patch.alt : cur.alt,
      title: patch.title !== undefined ? patch.title : cur.title,
    },
  });
}
