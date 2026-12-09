import { createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "ps.blogpost.";

function secret(): string | null {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || null;
}

/** Signed token: postId.exp.sig (opaque to client). */
export function signPostViewToken(postId: string): string {
  const key = secret();
  if (!key) {
    throw new Error("AUTH_SECRET is not set");
  }
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30;
  const payload = `${postId}.${exp}`;
  const sig = createHmac("sha256", key).update(`${PREFIX}${payload}`).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyPostViewToken(token: string | undefined, postId: string): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [pid, expStr, sig] = parts;
  if (!sig || pid !== postId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const key = secret();
  if (!key) return false;
  const payload = `${pid}.${expStr}`;
  const expected = createHmac("sha256", key).update(`${PREFIX}${payload}`).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function postViewCookieName(postId: string): string {
  return `ps_post_view_${postId}`;
}
