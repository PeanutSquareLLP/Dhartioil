import { prisma, type ApiKey, type ApiRequestLog, type Prisma } from "@repo/db";
import { generateApiKey, hashApiKey, looksLikeApiKey } from "./api-key.crypto";

export type ApiKeyListItem = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  createdBy: { id: string; email: string; name: string | null };
  _count: { requestLogs: number };
};

export type ResolvedApiKey = Pick<
  ApiKey,
  "id" | "name" | "keyPrefix" | "createdById" | "revokedAt" | "expiresAt" | "lastUsedAt"
>;

export async function listApiKeys(): Promise<ApiKeyListItem[]> {
  return prisma.apiKey.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsedAt: true,
      revokedAt: true,
      expiresAt: true,
      createdAt: true,
      createdBy: { select: { id: true, email: true, name: true } },
      _count: { select: { requestLogs: true } },
    },
  });
}

export async function getApiKeyById(id: string) {
  return prisma.apiKey.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsedAt: true,
      revokedAt: true,
      expiresAt: true,
      createdAt: true,
      updatedAt: true,
      createdBy: { select: { id: true, email: true, name: true } },
      _count: { select: { requestLogs: true } },
    },
  });
}

export async function createApiKey(input: {
  name: string;
  createdById: string;
  expiresAt?: Date | null;
}): Promise<{ key: ApiKey; plaintext: string }> {
  const name = input.name.trim();
  if (!name) throw new Error("Name is required");
  const { plaintext, keyHash, keyPrefix } = generateApiKey();
  const key = await prisma.apiKey.create({
    data: {
      name,
      keyHash,
      keyPrefix,
      createdById: input.createdById,
      expiresAt: input.expiresAt ?? null,
    },
  });
  return { key, plaintext };
}

export async function revokeApiKey(id: string): Promise<void> {
  const existing = await prisma.apiKey.findUnique({ where: { id }, select: { id: true, revokedAt: true } });
  if (!existing) throw new Error("API key not found");
  if (existing.revokedAt) return;
  await prisma.apiKey.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
}

export async function resolveApiKeyFromPlaintext(plaintext: string): Promise<ResolvedApiKey | null> {
  if (!looksLikeApiKey(plaintext)) return null;
  const keyHash = hashApiKey(plaintext);
  const key = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      createdById: true,
      revokedAt: true,
      expiresAt: true,
      lastUsedAt: true,
    },
  });
  if (!key) return null;
  if (key.revokedAt) return null;
  if (key.expiresAt && key.expiresAt.getTime() <= Date.now()) return null;
  return key;
}

export async function touchApiKeyLastUsed(id: string): Promise<void> {
  await prisma.apiKey.update({
    where: { id },
    data: { lastUsedAt: new Date() },
  });
}

export async function writeApiRequestLog(input: {
  apiKeyId: string;
  method: string;
  path: string;
  statusCode: number;
  ip: string;
  userAgent?: string | null;
  durationMs?: number | null;
  errorMessage?: string | null;
}): Promise<ApiRequestLog> {
  return prisma.apiRequestLog.create({
    data: {
      apiKeyId: input.apiKeyId,
      method: input.method,
      path: input.path.slice(0, 2000),
      statusCode: input.statusCode,
      ip: input.ip.slice(0, 128),
      userAgent: input.userAgent?.slice(0, 512) ?? null,
      durationMs: input.durationMs ?? null,
      errorMessage: input.errorMessage?.slice(0, 4000) ?? null,
    },
  });
}

export async function listApiRequestLogs(
  apiKeyId: string,
  opts: { page?: number; limit?: number } = {},
): Promise<{ items: ApiRequestLog[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(100, Math.max(1, opts.limit ?? 50));
  const skip = (page - 1) * limit;
  const where: Prisma.ApiRequestLogWhereInput = { apiKeyId };
  const [items, total] = await Promise.all([
    prisma.apiRequestLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.apiRequestLog.count({ where }),
  ]);
  return { items, total, page, limit };
}
