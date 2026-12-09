import { notFound } from "next/navigation";
import { SUPER_ADMIN_SLUG } from "@repo/db/rbac";
import { AdminBackLink } from "@/components/admin-back-link";
import { getUserPermissionContext, requirePermission } from "@/lib/rbac";
import { RoleForm } from "@/modules/rbac/role-form";
import { getRoleById } from "@/modules/rbac/rbac.service";

export const dynamic = "force-dynamic";

export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("roles", "view");
  const { id } = await params;
  const [role, ctx] = await Promise.all([getRoleById(id), getUserPermissionContext()]);
  if (!role) notFound();

  const readOnly = role.isSystem || role.slug === SUPER_ADMIN_SLUG;
  if (!readOnly) {
    await requirePermission("roles", "update");
  }

  const canDelete =
    !readOnly &&
    role._count.users === 0 &&
    Boolean(ctx && (ctx.isSuperAdmin || ctx.permissionKeys.has("roles.delete")));

  const permissionKeys = role.permissions.map((p) => p.permission.key);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <AdminBackLink href="/admin/roles" label="Back to Roles" />
        <h1 className="text-2xl font-semibold tracking-tight">
          {readOnly ? "View role" : "Edit role"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {readOnly
            ? "System roles cannot be edited."
            : "Update the name and permission matrix for this role."}
        </p>
      </div>
      <RoleForm
        mode="edit"
        roleId={role.id}
        readOnly={readOnly}
        canDelete={canDelete}
        initial={{
          name: role.name,
          description: role.description ?? "",
          permissionKeys,
        }}
      />
    </div>
  );
}
