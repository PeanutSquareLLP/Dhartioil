import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@repo/db";

import { auth } from "@/auth";
import { cmsEnabled } from "@/lib/cms-enabled";
import {
  canViewAdminPath,
  getUserPermissionContext,
  type UserPermissionContext,
} from "@/lib/rbac";
import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";
import { AdminForbidden } from "./admin-forbidden";
import { AdminShell } from "./admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!cmsEnabled) notFound();

  const session = await auth();

  let userEmail = session?.user?.email ?? null;
  let userName: string | null = session?.user?.name ?? null;

  if (session?.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true },
    });
    if (user) {
      userEmail = user.email;
      userName = user.name;
    }
  }

  const [permissionCtx, brand] = await Promise.all([
    getUserPermissionContext(),
    getResolvedSiteBrand(),
  ]);
  const brandLogo = {
    src: brand.logo.src,
    alt: brand.logo.alt || brand.siteName,
  };
  const siteName = brand.siteName;
  const headerList = await headers();
  const pathname = headerList.get("x-pathname")?.trim() || "/admin";

  if (!permissionCtx) {
    return (
      <AdminShell
        userEmail={userEmail}
        userName={userName}
        permissionKeys={[]}
        brandLogo={brandLogo}
        siteName={siteName}
      >
        <AdminForbidden message="Your account is missing a CMS role, is inactive, or your session is stale. Sign out, then sign back in. If this continues, ask a Super Admin to assign you a role (or run npm run db:repair-rbac in packages/db)." />
      </AdminShell>
    );
  }

  if (!canViewAdminPath(permissionCtx, pathname)) {
    return (
      <AdminShell
        userEmail={userEmail}
        userName={userName}
        permissionKeys={Array.from(permissionCtx.permissionKeys)}
        isSuperAdmin={permissionCtx.isSuperAdmin}
        brandLogo={brandLogo}
        siteName={siteName}
      >
        <AdminForbidden />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      userEmail={userEmail}
      userName={userName}
      permissionKeys={Array.from(permissionCtx.permissionKeys)}
      isSuperAdmin={permissionCtx.isSuperAdmin}
      brandLogo={brandLogo}
      siteName={siteName}
    >
      {children}
    </AdminShell>
  );
}

export type { UserPermissionContext };
