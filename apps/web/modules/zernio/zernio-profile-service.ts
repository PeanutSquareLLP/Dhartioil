import type { PrismaClient } from "@repo/db";
import { getZernioClient, loadZernioSettings } from "@/lib/plugins/zernio-host";

/** Ensures a single tenant profile row exists and returns its Zernio profile id. */
export async function ensureZernioTenantProfile(db: PrismaClient): Promise<{ id: string; zernioProfileId: string }> {
  const existing = await db.zernioTenantProfile.findFirst({ orderBy: { createdAt: "asc" } });
  if (existing) return { id: existing.id, zernioProfileId: existing.zernioProfileId };

  const client = await getZernioClient();
  const { profileName } = await loadZernioSettings();
  const zernioProfileId = await client.createProfile(profileName, "Default profile for CMS social channels");
  const row = await db.zernioTenantProfile.create({ data: { zernioProfileId, name: profileName } });
  return { id: row.id, zernioProfileId: row.zernioProfileId };
}

/** Pulls accounts from Zernio and upserts into `ZernioSocialAccount`. */
export async function syncZernioSocialAccounts(db: PrismaClient): Promise<number> {
  const client = await getZernioClient();
  const tenant = await ensureZernioTenantProfile(db);
  const accounts = await client.listAccounts();
  const seen: string[] = [];
  for (const { account: m, raw } of accounts) {
    if (!m.zernioAccountId || !m.platform) continue;
    seen.push(m.zernioAccountId);
    const data = {
      platform: m.platform,
      username: m.username,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      profileJson: raw as object,
      disconnectedAt: null,
    };
    await db.zernioSocialAccount.upsert({
      where: { zernioAccountId: m.zernioAccountId },
      create: { tenantProfileId: tenant.id, zernioAccountId: m.zernioAccountId, ...data },
      update: data,
    });
  }
  return seen.length;
}
