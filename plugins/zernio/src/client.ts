import type { ZernioAccount, ZernioPostResult } from "./types";

export const ZERNIO_API_BASE = "https://zernio.com/api/v1";

export class ZernioApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ZernioApiError";
  }
}

type Json = Record<string, unknown>;

function str(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

/** Pull a readable message out of a Zernio error body without echoing secrets. */
function errorMessage(status: number, text: string, what: string): string {
  try {
    const j = JSON.parse(text) as Json;
    const m = str(j.error) ?? str(j.message) ?? str((j.error as Json | undefined)?.message);
    if (m) return `${what} failed (${status}): ${m.slice(0, 300)}`;
  } catch {
    /* not JSON */
  }
  return `${what} failed (${status})`;
}

export function mapZernioAccount(raw: Json): ZernioAccount {
  return {
    zernioAccountId: String(raw._id ?? raw.id ?? ""),
    platform: String(raw.platform ?? "").toLowerCase(),
    username: str(raw.username) ?? str(raw.handle) ?? str(raw.screenName),
    displayName: str(raw.displayName) ?? str(raw.name) ?? str(raw.display_name),
    avatarUrl: str(raw.profileImageUrl) ?? str(raw.avatarUrl) ?? str(raw.picture),
  };
}

function mapPost(data: Json): ZernioPostResult {
  const post = ((data.post as Json | undefined) ?? data) as Json;
  const platforms = Array.isArray(post.platforms) ? (post.platforms as Json[]) : [];
  return {
    id: String(post._id ?? post.id ?? ""),
    status: String(post.status ?? "unknown"),
    platforms: platforms.map((p) => ({
      platform: String(p.platform ?? ""),
      status: String(p.status ?? ""),
      platformPostUrl: str(p.platformPostUrl) ?? undefined,
      errorMessage: str(p.errorMessage) ?? str(p.error) ?? undefined,
    })),
  };
}

export type ZernioClient = ReturnType<typeof createZernioClient>;

/** Thin REST client for https://docs.zernio.com. The key is passed in, never read from code. */
export function createZernioClient(apiKey: string, opts: { baseUrl?: string; fetchImpl?: typeof fetch } = {}) {
  if (!apiKey) throw new Error("Zernio API key is not set");
  const base = (opts.baseUrl ?? ZERNIO_API_BASE).replace(/\/$/, "");
  const f = opts.fetchImpl ?? fetch;

  async function call(method: string, path: string, what: string, body?: unknown, okStatuses: number[] = []): Promise<Json> {
    const res = await f(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok && !okStatuses.includes(res.status)) throw new ZernioApiError(errorMessage(res.status, text, what), res.status);
    if (!text) return {};
    try {
      const parsed = JSON.parse(text) as unknown;
      return Array.isArray(parsed) ? { data: parsed } : (parsed as Json);
    } catch {
      return {};
    }
  }

  return {
    async createProfile(name: string, description = "Website CMS"): Promise<string> {
      const data = await call("POST", "/profiles", "Zernio profile create", { name, description });
      const prof = ((data.profile as Json | undefined) ?? data) as Json;
      const id = str(prof._id) ?? str(prof.id);
      if (!id) throw new Error("Zernio profile create: missing id");
      return id;
    },

    /** OAuth URL to send the admin's browser to. Zernio redirects back to `redirectUrl`. */
    async getConnectUrl(platform: string, profileId: string, redirectUrl: string): Promise<string> {
      const q = new URLSearchParams({ profileId, redirect_url: redirectUrl });
      const data = await call("GET", `/connect/${encodeURIComponent(platform)}?${q}`, "Zernio connect");
      const url = str(data.authUrl) ?? str(data.url) ?? str(data.auth_url);
      if (!url) throw new Error("Zernio connect: no auth URL in response");
      return url;
    },

    async listAccounts(): Promise<{ account: ZernioAccount; raw: Json }[]> {
      const data = await call("GET", "/accounts", "Zernio list accounts");
      const list = (Array.isArray(data.accounts) ? data.accounts : Array.isArray(data.data) ? data.data : []) as Json[];
      return list.map((raw) => ({ account: mapZernioAccount(raw), raw }));
    },

    async deleteAccount(accountId: string): Promise<void> {
      await call("DELETE", `/accounts/${encodeURIComponent(accountId)}`, "Zernio disconnect", undefined, [404]);
    },

    async createPost(body: Json): Promise<ZernioPostResult> {
      return mapPost(await call("POST", "/posts", "Zernio create post", body));
    },

    async getPost(postId: string): Promise<ZernioPostResult> {
      return mapPost(await call("GET", `/posts/${encodeURIComponent(postId)}`, "Zernio get post"));
    },

    /** Removes a draft/scheduled/failed post. Published posts cannot be deleted this way. */
    async deletePost(postId: string): Promise<void> {
      await call("DELETE", `/posts/${encodeURIComponent(postId)}`, "Zernio delete post", undefined, [404]);
    },
  };
}
