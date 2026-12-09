"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@repo/db";
import { requirePermission } from "@/lib/rbac";
import { syncZernioSocialAccounts } from "./zernio-profile-service";
import { getZernioClient } from "@/lib/plugins/zernio-host";

export async function zernioSyncAccountsAction(): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    await requirePermission("social_accounts", "update");
    const count = await syncZernioSocialAccounts(prisma);
    revalidatePath("/admin/accounts");
    return { ok: true, count };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Sync failed";
    return { ok: false, error: msg };
  }
}

export async function zernioDisconnectAccountAction(
  zernioAccountId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requirePermission("social_accounts", "delete");
    await (await getZernioClient()).deleteAccount(zernioAccountId);
    await prisma.zernioSocialAccount.updateMany({
      where: { zernioAccountId },
      data: { disconnectedAt: new Date() },
    });
    revalidatePath("/admin/accounts");
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Disconnect failed";
    return { ok: false, error: msg };
  }
}
