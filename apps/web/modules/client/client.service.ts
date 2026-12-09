import { prisma, type Prisma } from "@repo/db";
import type { ClientCreateInput } from "./client.schema";
import type { z } from "zod";
import { clientUpdateSchema } from "./client.schema";

type ClientUpdateInput = z.infer<typeof clientUpdateSchema>;

export async function listClientsAdmin() {
  return prisma.client.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, slug: true, status: true, updatedAt: true },
  });
}

export async function getClientById(id: string) {
  return prisma.client.findUnique({ where: { id } });
}

export async function createClient(data: ClientCreateInput) {
  return prisma.client.create({
    data: {
      name: data.name,
      slug: data.slug,
      logoUrl: data.logoUrl && data.logoUrl !== "" ? data.logoUrl : undefined,
      website: data.website && data.website !== "" ? data.website : undefined,
      status: data.status,
      seo: data.seo as Prisma.InputJsonValue | undefined,
      ai: data.ai as Prisma.InputJsonValue | undefined,
      schema: data.schema as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function updateClient(input: ClientUpdateInput) {
  const { id, ...rest } = input;
  const data: Prisma.ClientUpdateInput = {};
  if (rest.name !== undefined) data.name = rest.name;
  if (rest.slug !== undefined) data.slug = rest.slug;
  if (rest.logoUrl !== undefined) data.logoUrl = rest.logoUrl && rest.logoUrl !== "" ? rest.logoUrl : null;
  if (rest.website !== undefined) data.website = rest.website && rest.website !== "" ? rest.website : null;
  if (rest.status !== undefined) data.status = rest.status;
  if (rest.seo !== undefined) data.seo = rest.seo as Prisma.InputJsonValue;
  if (rest.ai !== undefined) data.ai = rest.ai as Prisma.InputJsonValue;
  if (rest.schema !== undefined) data.schema = rest.schema as Prisma.InputJsonValue;
  return prisma.client.update({ where: { id }, data });
}

export async function deleteClient(id: string) {
  await prisma.client.delete({ where: { id } });
}
