import { NextResponse } from "next/server";
import {
  resolveApiKeyFromPlaintext,
  touchApiKeyLastUsed,
  type ResolvedApiKey,
} from "./api-key.service";

export class ApiKeyAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "ApiKeyAuthError";
    this.status = status;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match?.[1]) return null;
  return match[1].trim();
}

export async function requireApiKey(req: Request): Promise<ResolvedApiKey> {
  const token = extractBearerToken(req);
  if (!token) {
    throw new ApiKeyAuthError("Missing or invalid Authorization header. Use: Bearer <api_key>");
  }
  const key = await resolveApiKeyFromPlaintext(token);
  if (!key) {
    throw new ApiKeyAuthError("Invalid, revoked, or expired API key");
  }
  // Fire-and-forget last-used update (do not block the request on failure)
  void touchApiKeyLastUsed(key.id).catch((err) => {
    console.error("[requireApiKey] touch lastUsedAt failed", err);
  });
  return key;
}

export function apiKeyUnauthorizedResponse(err: unknown): NextResponse {
  const message = err instanceof ApiKeyAuthError ? err.message : "Unauthorized";
  const status = err instanceof ApiKeyAuthError ? err.status : 401;
  return NextResponse.json({ error: message }, { status });
}
