import { prisma, type Prisma } from "@repo/db";
import type { MenuCreateInput } from "./menu.schema";
import type { z } from "zod";
import { menuUpdateSchema } from "./menu.schema";

type MenuUpdateInput = z.infer<typeof menuUpdateSchema>;

function parseItems(items: string): Prisma.InputJsonValue {
  const parsed: unknown = JSON.parse(items);
  if (parsed === null || typeof parsed !== "object") {
    throw new Error("Menu items must be a JSON object or array");
  }
  return parsed as Prisma.InputJsonValue;
}

export async function listMenusAdmin() {
  return prisma.menu.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, slug: true, status: true, updatedAt: true },
  });
}

export async function getMenuById(id: string) {
  return prisma.menu.findUnique({ where: { id } });
}

export async function createMenu(data: MenuCreateInput) {
  return prisma.menu.create({
    data: {
      name: data.name,
      slug: data.slug,
      items: parseItems(data.items),
      status: data.status,
    },
  });
}

export async function updateMenu(input: MenuUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.MenuUpdateInput = {};
  if (rest.name !== undefined) data.name = rest.name;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.items !== undefined) data.items = parseItems(rest.items);
  if (rest.status !== undefined) data.status = rest.status;
  return prisma.menu.update({ where: { id }, data });
}

export async function deleteMenu(id: string) {
  await prisma.menu.delete({ where: { id } });
}

export function serializeMenuItems(items: unknown): string {
  return JSON.stringify(items ?? [], null, 2);
}
