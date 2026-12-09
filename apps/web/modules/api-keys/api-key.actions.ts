"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/rbac";
import { createApiKey, revokeApiKey } from "./api-key.service";
import { API_KEY_REVEAL_COOKIE } from "./api-key-constants";
import { clearApiKeyReveal, putApiKeyReveal } from "./api-key-reveal-store";

const nameSchema = z.string().min(1, "Name is required").max(200);

export async function createApiKeyAction(fd: FormData) {
  const session = await requirePermission("api_keys", "create");
  const name = nameSchema.parse(String(fd.get("name") ?? ""));
  const expiresRaw = String(fd.get("expiresAt") ?? "").trim();
  let expiresAt: Date | null = null;
  if (expiresRaw) {
    const d = new Date(expiresRaw);
    if (Number.isNaN(d.getTime())) throw new Error("Invalid expiry date");
    if (d.getTime() <= Date.now()) throw new Error("Expiry must be in the future");
    expiresAt = d;
  }

  const { key, plaintext } = await createApiKey({
    name,
    createdById: session.user!.id!,
    expiresAt,
  });

  const token = putApiKeyReveal(key.id, plaintext);

  const jar = await cookies();
  jar.set(API_KEY_REVEAL_COOKIE, JSON.stringify({ id: key.id, plaintext }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/admin/api-keys",
    maxAge: 120,
    secure: process.env.NODE_ENV === "production",
  });

  revalidatePath("/admin/api-keys");
  redirect(`/admin/api-keys/${key.id}?reveal=${token}`);
}

export async function revokeApiKeyAction(id: string) {
  await requirePermission("api_keys", "delete");
  await revokeApiKey(id);
  revalidatePath("/admin/api-keys");
  revalidatePath(`/admin/api-keys/${id}`);
}

/** Clear the one-time reveal cookie + in-memory store entry. */
export async function clearApiKeyRevealCookieAction(keyId?: string) {
  await requirePermission("api_keys", "view");
  const jar = await cookies();
  jar.delete({ name: API_KEY_REVEAL_COOKIE, path: "/admin/api-keys" });
  if (keyId) clearApiKeyReveal(keyId);
}
