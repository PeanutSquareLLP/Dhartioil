import { notFound } from "next/navigation";
import { AdminBackLink } from "@/components/admin-back-link";
import { getUserPermissionContext, requirePermission } from "@/lib/rbac";
import { UserForm } from "@/modules/rbac/user-form";
import { getUserById, listRoleOptions } from "@/modules/rbac/rbac.service";

export const dynamic = "force-dynamic";

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("users", "update");
  const { id } = await params;
  const [user, roles, ctx] = await Promise.all([
    getUserById(id),
    listRoleOptions(),
    getUserPermissionContext(),
  ]);
  if (!user) notFound();

  const canDelete =
    Boolean(ctx && (ctx.isSuperAdmin || ctx.permissionKeys.has("users.delete"))) &&
    session.user.id !== user.id;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/users" label="Back to Users" />
        <h1 className="text-2xl font-semibold tracking-tight">Edit user</h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
      <UserForm
        mode="edit"
        userId={user.id}
        roles={roles}
        canDelete={canDelete}
        initial={{
          name: user.name ?? "",
          email: user.email,
          rbacRoleId: user.rbacRoleId ?? roles[0]?.id ?? "",
          isActive: user.isActive,
        }}
      />
    </div>
  );
}
