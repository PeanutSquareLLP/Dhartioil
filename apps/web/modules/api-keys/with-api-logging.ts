import { NextResponse } from "next/server";
import { extractClientIp } from "@/lib/forms/spam-guard";
import { checkApiRateLimit } from "./api-rate-limit";
import { writeApiRequestLog, type ResolvedApiKey } from "./api-key.service";
import { ApiKeyAuthError, apiKeyUnauthorizedResponse, requireApiKey } from "./require-api-key";

/** Same trusted-proxy rules as form rate limits (see extractClientIp). */
export function clientIpFromRequest(req: Request): string {
  return extractClientIp(req.headers) ?? "unknown";
}

type ApiHandler = (req: Request, ctx: { apiKey: ResolvedApiKey; params: Record<string, string> }) => Promise<Response>;

/**
 * Authenticate with API key, run handler, and always write an ApiRequestLog row.
 */
export function withApiLogging(handler: ApiHandler) {
  return async (req: Request, routeCtx?: { params?: Promise<Record<string, string>> }): Promise<Response> => {
    const started = Date.now();
    const url = new URL(req.url);
    const path = `${url.pathname}${url.search}`;
    const method = req.method;
    const ip = clientIpFromRequest(req);
    const userAgent = req.headers.get("user-agent");

    let apiKey: ResolvedApiKey | null = null;
    let response: Response;
    let errorMessage: string | null = null;

    try {
      apiKey = await requireApiKey(req);
      const limit = checkApiRateLimit(apiKey.id, ip);
      if (!limit.ok) {
        errorMessage = "Rate limit exceeded";
        response = NextResponse.json(
          { error: "Rate limit exceeded" },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
        );
      } else {
        const params = routeCtx?.params ? await routeCtx.params : {};
        response = await handler(req, { apiKey, params });
      }
    } catch (err) {
      if (err instanceof ApiKeyAuthError || (err instanceof Error && err.name === "ApiKeyAuthError")) {
        response = apiKeyUnauthorizedResponse(err);
        errorMessage = err instanceof Error ? err.message : "Unauthorized";
      } else {
        console.error(`[api/v1] ${method} ${path}`, err);
        errorMessage = err instanceof Error ? err.message : "Internal server error";
        response = NextResponse.json({ error: "Internal server error" }, { status: 500 });
      }
    }

    const statusCode = response.status;
    const durationMs = Date.now() - started;

    if (apiKey) {
      void writeApiRequestLog({
        apiKeyId: apiKey.id,
        method,
        path,
        statusCode,
        ip,
        userAgent,
        durationMs,
        errorMessage: statusCode >= 400 ? errorMessage ?? (await peekErrorMessage(response)) : null,
      }).catch((logErr) => {
        console.error("[withApiLogging] failed to write log", logErr);
      });
    }

    return response;
  };
}

async function peekErrorMessage(response: Response): Promise<string | null> {
  try {
    const clone = response.clone();
    const data = (await clone.json()) as { error?: unknown };
    return typeof data.error === "string" ? data.error : null;
  } catch {
    return null;
  }
}
