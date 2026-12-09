import { createSign } from "node:crypto";
import type { IndexingNotificationType, IndexingResult } from "./types";

export type ServiceAccount = { client_email: string; private_key: string; token_uri?: string };

const SCOPE = "https://www.googleapis.com/auth/indexing";
const PUBLISH_URL = "https://indexing.googleapis.com/v3/urlNotifications:publish";

/**
 * Turn a pasted key into JSON text. Accepts the raw JSON key or the same JSON
 * base64-encoded (standard or URL-safe, line breaks allowed), with surrounding
 * whitespace and matching quotes stripped. Mirrors how the insights plugin
 * reads GOOGLE_SERVICE_ACCOUNT_JSON.
 */
export function decodeServiceAccountText(raw: string | null | undefined): string | null {
  let s = raw?.trim() ?? "";
  while (s.length >= 2 && (s[0] === '"' || s[0] === "'") && s[s.length - 1] === s[0]) s = s.slice(1, -1).trim();
  if (!s) return null;
  if (s.startsWith("{")) return s;
  const compact = s.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) return null;
  const decoded = Buffer.from(compact.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8").trim();
  return decoded.startsWith("{") ? decoded : null;
}

/** Parse a service-account key (raw JSON or base64 JSON). Returns null when it is not usable. */
export function parseServiceAccount(raw: string | null | undefined): ServiceAccount | null {
  const text = decodeServiceAccountText(raw);
  if (!text) return null;
  try {
    const j = JSON.parse(text) as Record<string, unknown>;
    if (typeof j.client_email !== "string" || typeof j.private_key !== "string") return null;
    const private_key = j.private_key.replace(/\\n/g, "\n");
    if (!private_key.includes("PRIVATE KEY")) return null;
    return {
      client_email: j.client_email,
      private_key,
      token_uri: typeof j.token_uri === "string" ? j.token_uri : undefined,
    };
  } catch {
    return null;
  }
}

export const GOOGLE_JOBS_ENV_VAR = "GOOGLE_JOBS_SERVICE_ACCOUNT_JSON";
export const INSIGHTS_ENV_VAR = "GOOGLE_SERVICE_ACCOUNT_JSON";
export type ServiceAccountEnvVar = typeof GOOGLE_JOBS_ENV_VAR | typeof INSIGHTS_ENV_VAR;

/**
 * Read the key from the environment. GOOGLE_JOBS_SERVICE_ACCOUNT_JSON wins when set;
 * otherwise the insights dashboard's GOOGLE_SERVICE_ACCOUNT_JSON is reused.
 * `envVar` names the variable that was read (even when its value is invalid).
 */
export function readServiceAccountFromEnv(
  env: Record<string, string | undefined> = process.env,
): { sa: ServiceAccount | null; envVar: ServiceAccountEnvVar | null } {
  for (const envVar of [GOOGLE_JOBS_ENV_VAR, INSIGHTS_ENV_VAR] as const) {
    const v = env[envVar];
    if (v?.trim()) return { sa: parseServiceAccount(v), envVar };
  }
  return { sa: null, envVar: null };
}

const b64url = (s: string | Buffer) =>
  Buffer.from(s).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

export function buildServiceAccountJwt(sa: ServiceAccount, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: SCOPE,
      aud: sa.token_uri ?? "https://oauth2.googleapis.com/token",
      iat,
      exp: iat + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;
}

type FetchLike = typeof fetch;

let cachedToken: { email: string; token: string; exp: number } | null = null;

async function getAccessToken(sa: ServiceAccount, fetchImpl: FetchLike, timeoutMs: number): Promise<string> {
  if (cachedToken && cachedToken.email === sa.client_email && cachedToken.exp > Date.now() + 60_000) {
    return cachedToken.token;
  }
  const res = await fetchImpl(sa.token_uri ?? "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: buildServiceAccountJwt(sa),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !body.access_token) throw new Error(`token request failed (${res.status}): ${body.error_description ?? "no access token"}`);
  cachedToken = { email: sa.client_email, token: body.access_token, exp: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

/**
 * Tell Google a job URL changed or was removed. Never throws: failures come
 * back as { ok: false, error } so the caller can log them.
 */
export async function publishUrlNotification(
  sa: ServiceAccount,
  url: string,
  type: IndexingNotificationType,
  opts: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<IndexingResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const at = new Date().toISOString();
  try {
    const token = await getAccessToken(sa, fetchImpl, timeoutMs);
    const res = await fetchImpl(PUBLISH_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ url, type }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, url, type, status: res.status, error: text.slice(0, 500) || res.statusText, at };
    }
    return { ok: true, url, type, status: res.status, at };
  } catch (e) {
    return { ok: false, url, type, error: e instanceof Error ? e.message : String(e), at };
  }
}
