import { unstable_cache } from "next/cache";
import { cache } from "react";
import { prisma, type PrismaClient } from "@repo/db";
import type { SiteIdentityFormValues } from "./schema";

export const SITE_IDENTITY_ID = "default";
export const SITE_IDENTITY_TAG = "site-identity";

export type SiteIdentityRow = {
  siteTitle: string | null;
  tagline: string | null;
  logoUrl: string | null;
  footerLogoUrl: string | null;
  faviconUrl: string | null;
  updatedAt: Date;
};

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isSiteIdentityPrismaReady(): boolean {
  const client = prisma as unknown as { siteIdentity?: { findUnique: unknown } };
  return Boolean(client.siteIdentity?.findUnique);
}

function mapSiteIdentityRow(row: {
  siteTitle: string | null;
  tagline: string | null;
  logoUrl: string | null;
  footerLogoUrl: string | null;
  faviconUrl: string | null;
  updatedAt: Date | string;
}): SiteIdentityRow {
  return {
    siteTitle: row.siteTitle,
    tagline: row.tagline,
    logoUrl: row.logoUrl,
    footerLogoUrl: row.footerLogoUrl,
    faviconUrl: row.faviconUrl,
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
  };
}

async function querySiteIdentity(db: PrismaClient): Promise<SiteIdentityRow | null> {
  if (!isSiteIdentityPrismaReady()) return null;
  const row = await db.siteIdentity.findUnique({ where: { id: SITE_IDENTITY_ID } });
  if (!row) return null;
  return mapSiteIdentityRow(row);
}

/** Tagged Next.js data cache so revalidateTags([SITE_IDENTITY_TAG]) actually works. */
const getCachedSiteIdentity = unstable_cache(
  async (): Promise<SiteIdentityRow | null> => querySiteIdentity(prisma),
  ["site-identity", SITE_IDENTITY_ID],
  { tags: [SITE_IDENTITY_TAG] },
);

/** Per-request dedupe + tagged cache for the default Prisma client. */
export const getSiteIdentity = cache(async function getSiteIdentity(
  db: PrismaClient = prisma,
): Promise<SiteIdentityRow | null> {
  if (db !== prisma) return querySiteIdentity(db);
  return getCachedSiteIdentity();
});

export async function upsertSiteIdentity(
  input: SiteIdentityFormValues,
  db: PrismaClient = prisma,
): Promise<SiteIdentityRow> {
  const data = {
    siteTitle: emptyToNull(input.siteTitle),
    tagline: emptyToNull(input.tagline),
    logoUrl: emptyToNull(input.logoUrl),
    footerLogoUrl: emptyToNull(input.footerLogoUrl),
    faviconUrl: emptyToNull(input.faviconUrl),
  };

  const row = await db.siteIdentity.upsert({
    where: { id: SITE_IDENTITY_ID },
    create: { id: SITE_IDENTITY_ID, ...data },
    update: data,
  });

  return mapSiteIdentityRow(row);
}
