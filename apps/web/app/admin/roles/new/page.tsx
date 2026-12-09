import { AdminBackLink } from "@/components/admin-back-link";
import { requirePermission } from "@/lib/rbac";
import { RoleForm } from "@/modules/rbac/role-form";

export const dynamic = "force-dynamic";

export default async function NewRolePage() {
  await requirePermission("roles", "create");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <AdminBackLink href="/admin/roles" label="Back to Roles" />
        <h1 className="text-2xl font-semibold tracking-tight">New role</h1>
        <p className="text-sm text-muted-foreground">
          Set a name and choose which modules this role can access.
        </p>
      </div>
      <RoleForm mode="create" />
    </div>
  );
}
