"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { RBAC_ACTIONS, RBAC_MODULES, type RbacModuleKey } from "@repo/db/rbac";

import { AdminServerForm } from "@/components/admin-server-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { createRoleAction, deleteRoleAction, updateRoleAction } from "@/modules/rbac/rbac.actions";

type RoleFormProps = {
  mode: "create" | "edit";
  roleId?: string;
  readOnly?: boolean;
  initial?: {
    name: string;
    description: string;
    permissionKeys: string[];
  };
  canDelete?: boolean;
};

const ACTION_LABELS: Record<(typeof RBAC_ACTIONS)[number], string> = {
  view: "View",
  create: "Create",
  update: "Edit",
  delete: "Delete",
};

export function RoleForm({ mode, roleId, readOnly, initial, canDelete }: RoleFormProps) {
  const router = useRouter();
  const [pendingDelete, startDelete] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(initial?.permissionKeys ?? []),
  );

  const groups = useMemo(() => {
    const map = new Map<string, Array<(typeof RBAC_MODULES)[number]>>();
    for (const mod of RBAC_MODULES) {
      const list = map.get(mod.group) ?? [];
      list.push(mod);
      map.set(mod.group, list);
    }
    return Array.from(map.entries());
  }, []);

  function toggle(key: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggleModule(module: RbacModuleKey, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const action of RBAC_ACTIONS) {
        const key = `${module}.${action}`;
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }

  const action =
    mode === "create"
      ? createRoleAction
      : async (fd: FormData) => {
          if (!roleId) throw new Error("Missing role id");
          await updateRoleAction(roleId, fd);
        };

  return (
    <div className="space-y-6">
      <AdminServerForm
        action={action}
        successToast={mode === "create" ? "Role created" : "Role updated"}
        className="space-y-6 rounded-xl border bg-card p-6"
      >
        {Array.from(selected).map((key) => (
          <input key={key} type="hidden" name="permissionKeys" value={key} />
        ))}

        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            required
            defaultValue={initial?.name ?? ""}
            disabled={readOnly}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <textarea
            id="description"
            name="description"
            rows={2}
            defaultValue={initial?.description ?? ""}
            disabled={readOnly}
            className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
          />
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Permissions</h2>
            <p className="text-sm text-muted-foreground">
              Choose View, Create, Edit, and Delete for each module.
            </p>
          </div>

          {groups.map(([group, modules]) => (
            <div key={group} className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {group}
              </p>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Module</th>
                      {RBAC_ACTIONS.map((a) => (
                        <th key={a} className="px-2 py-2 text-center font-medium">
                          {ACTION_LABELS[a]}
                        </th>
                      ))}
                      <th className="px-2 py-2 text-center font-medium">All</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(modules).map((mod) => {
                      const allOn = RBAC_ACTIONS.every((a) => selected.has(`${mod.key}.${a}`));
                      return (
                        <tr key={mod.key} className="border-t">
                          <td className="px-3 py-2 font-medium">{mod.label}</td>
                          {RBAC_ACTIONS.map((a) => {
                            const key = `${mod.key}.${a}`;
                            return (
                              <td key={a} className="px-2 py-2 text-center">
                                <input
                                  type="checkbox"
                                  className="size-4 rounded border-input"
                                  checked={selected.has(key)}
                                  disabled={readOnly}
                                  onChange={(e) => toggle(key, e.target.checked)}
                                  aria-label={`${mod.label} ${ACTION_LABELS[a]}`}
                                />
                              </td>
                            );
                          })}
                          <td className="px-2 py-2 text-center">
                            <input
                              type="checkbox"
                              className="size-4 rounded border-input"
                              checked={allOn}
                              disabled={readOnly}
                              onChange={(e) => toggleModule(mod.key, e.target.checked)}
                              aria-label={`${mod.label} all`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        {!readOnly ? (
          <div className="flex gap-2">
            <Button type="submit">{mode === "create" ? "Create role" : "Save changes"}</Button>
            <Button type="button" variant="outline" asChild>
              <Link href="/admin/roles">Cancel</Link>
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/roles">Back</Link>
          </Button>
        )}
      </AdminServerForm>

      {mode === "edit" && canDelete && roleId && !readOnly ? (
        <div className="rounded-xl border border-destructive/30 bg-card p-6">
          <h2 className="text-lg font-medium tracking-tight text-destructive">Delete role</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Only roles with no assigned users can be deleted.
          </p>
          <Button
            type="button"
            variant="destructive"
            className="mt-4"
            disabled={pendingDelete}
            onClick={() => {
              if (!confirm("Delete this role?")) return;
              startDelete(async () => {
                await runWithAdminToast({ success: "Role deleted" }, async () => {
                  await deleteRoleAction(roleId);
                });
                router.push("/admin/roles");
              });
            }}
          >
            {pendingDelete ? "Deleting…" : "Delete role"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
