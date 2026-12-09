import { z } from "zod";
import { RBAC_ACTIONS, RBAC_MODULES } from "@repo/db/rbac";

export const userCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().email("Valid email required").max(320),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  rbacRoleId: z.string().min(1, "Role is required"),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().email("Valid email required").max(320),
  password: z
    .string()
    .max(200)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => v === undefined || v.length >= 8, {
      message: "Password must be at least 8 characters",
    }),
  rbacRoleId: z.string().min(1, "Role is required"),
  isActive: z.boolean().default(true),
});

export const roleCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(2000).optional(),
  permissionKeys: z.array(z.string()).default([]),
});

export const roleUpdateSchema = roleCreateSchema;

const moduleKeys = new Set<string>(RBAC_MODULES.map((m) => m.key));
const actionKeys = new Set<string>(RBAC_ACTIONS);

export function parsePermissionKeysFromForm(fd: FormData): string[] {
  const keys = fd.getAll("permissionKeys").map(String);
  return keys.filter((key) => {
    const [mod, action] = key.split(".");
    return Boolean(mod && action && moduleKeys.has(mod) && actionKeys.has(action));
  });
}

export function parseIsActive(fd: FormData): boolean {
  const raw = fd.get("isActive");
  if (raw === null || raw === undefined) return false;
  const v = String(raw).toLowerCase();
  return v === "1" || v === "true" || v === "on" || v === "yes";
}
