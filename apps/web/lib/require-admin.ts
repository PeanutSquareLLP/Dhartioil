import { getUserPermissionContext, type StaffSession } from "@/lib/rbac";

/** Ensures the caller is an active CMS staff user with an assigned RBAC role. */
export async function requireAdmin(): Promise<StaffSession> {
  const ctx = await getUserPermissionContext();
  if (!ctx) {
    throw new Error("Unauthorized");
  }
  return ctx.session;
}
