import { AdminBackLink } from "@/components/admin-back-link";
import { requirePermission } from "@/lib/rbac";
import { UserForm } from "@/modules/rbac/user-form";
import { listRoleOptions } from "@/modules/rbac/rbac.service";

export const dynamic = "force-dynamic";

export default async function NewUserPage() {
  await requirePermission("users", "create");
  const roles = await listRoleOptions();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <AdminBackLink href="/admin/users" label="Back to Users" />
        <h1 className="text-2xl font-semibold tracking-tight">New user</h1>
        <p className="text-sm text-muted-foreground">Create a staff account and assign a role.</p>
      </div>
      <UserForm mode="create" roles={roles} />
    </div>
  );
}
