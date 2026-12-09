import { redirect } from "next/navigation";
import { AdminPageError } from "@/components/admin-page-error";
import { isPrismaTableMissingError } from "@/lib/forms/prisma-forms";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import type { SiteIdentityFormValues } from "@/lib/site-identity/schema";
import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";
import { getSiteIdentity, isSiteIdentityPrismaReady } from "@/lib/site-identity/settings";
import { siteBrand } from "@/modules/themes/site-brand";
import { SiteIdentityForm } from "@/modules/site-identity/site-identity-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminSiteIdentityPage() {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "site_identity", "view")) {
    redirect("/admin");
  }
  const canEdit = contextHasPermission(ctx, "site_identity", "update");

  const warnings: string[] = [];
  let persistEnabled = isSiteIdentityPrismaReady();
  if (!persistEnabled) {
    warnings.push(
      "Prisma client needs a refresh: run bun run db:generate from the repo root, then restart the dev server.",
    );
  }

  const resolved = await getResolvedSiteBrand();
  let initial: SiteIdentityFormValues = {
    siteTitle: resolved.siteName,
    tagline: resolved.tagline,
    logoUrl: "",
    footerLogoUrl: "",
    faviconUrl: "",
  };

  try {
    const row = await getSiteIdentity();
    if (row) {
      initial = {
        siteTitle: row.siteTitle ?? resolved.siteName,
        tagline: row.tagline ?? "",
        logoUrl: row.logoUrl ?? "",
        footerLogoUrl: row.footerLogoUrl ?? "",
        faviconUrl: row.faviconUrl ?? "",
      };
    }
  } catch (err) {
    console.error("[admin/site-identity] load failed", err);
    if (isPrismaTableMissingError(err)) {
      warnings.push(
        "Database table not found: run bun run db:deploy from the repo root. You can preview theme defaults below.",
      );
      persistEnabled = false;
    } else {
      return (
        <AdminPageError
          title="Site identity could not load"
          message={err instanceof Error ? err.message : "Unexpected error loading site identity."}
        />
      );
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {warnings.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}

      <SiteIdentityForm
        initial={initial}
        persistEnabled={persistEnabled}
        canEdit={canEdit}
        themeDefaults={{
          siteTitle: siteBrand.siteName,
          logoUrl: siteBrand.logo.src,
          footerLogoUrl: siteBrand.footerLogo.src,
          logoSize: { width: siteBrand.logo.width, height: siteBrand.logo.height },
          footerLogoSize: {
            width: siteBrand.footerLogo.width,
            height: siteBrand.footerLogo.height,
          },
        }}
      />
    </div>
  );
}
