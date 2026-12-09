"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { AdminServerForm } from "@/components/admin-server-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { createUserAction, deleteUserAction, updateUserAction } from "@/modules/rbac/rbac.actions";

type RoleOption = { id: string; name: string; slug: string };

type UserFormProps = {
  mode: "create" | "edit";
  userId?: string;
  initial?: {
    name: string;
    email: string;
    rbacRoleId: string;
    isActive: boolean;
  };
  roles: RoleOption[];
  canDelete?: boolean;
};

export function UserForm({ mode, userId, initial, roles, canDelete }: UserFormProps) {
  const router = useRouter();
  const [pendingDelete, startDelete] = useTransition();

  const action =
    mode === "create"
      ? createUserAction
      : async (fd: FormData) => {
          if (!userId) throw new Error("Missing user id");
          await updateUserAction(userId, fd);
        };

  return (
    <div className="space-y-6">
      <AdminServerForm
        action={action}
        successToast={mode === "create" ? "User created" : "User updated"}
        className="space-y-4 rounded-xl border bg-card p-6"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={initial?.name ?? ""} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="off"
            defaultValue={initial?.email ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">
            Password{mode === "edit" ? " (leave blank to keep current)" : ""}
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required={mode === "create"}
            minLength={mode === "create" ? 8 : undefined}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rbacRoleId">Role</Label>
          <select
            id="rbacRoleId"
            name="rbacRoleId"
            required
            defaultValue={initial?.rbacRoleId ?? roles[0]?.id ?? ""}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isActive"
            value="1"
            defaultChecked={initial?.isActive ?? true}
            className="size-4 rounded border-input"
          />
          Active (can sign in to the admin)
        </label>
        <div className="flex gap-2">
          <Button type="submit">{mode === "create" ? "Create user" : "Save changes"}</Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/users">Cancel</Link>
          </Button>
        </div>
      </AdminServerForm>

      {mode === "edit" && canDelete && userId ? (
        <div className="rounded-xl border border-destructive/30 bg-card p-6">
          <h2 className="text-lg font-medium tracking-tight text-destructive">Delete user</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Permanently removes this staff account. This cannot be undone.
          </p>
          <Button
            type="button"
            variant="destructive"
            className="mt-4"
            disabled={pendingDelete}
            onClick={() => {
              if (!confirm("Delete this user?")) return;
              startDelete(async () => {
                await runWithAdminToast({ success: "User deleted" }, async () => {
                  await deleteUserAction(userId);
                });
                router.push("/admin/users");
              });
            }}
          >
            {pendingDelete ? "Deleting…" : "Delete user"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
