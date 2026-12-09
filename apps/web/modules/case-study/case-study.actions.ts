"use server";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { caseStudyCreateSchema, caseStudyUpdateSchema } from "./case-study.schema";
import * as svc from "./case-study.service";

function tags(slugs: string[]) {
  revalidateTags(["case-studies", ...slugs.filter(Boolean).map((s) => `caseStudy:${s}`)]);
}

export async function createCaseStudyAction(raw: unknown) {
  await requirePermission("case_studies", "create");
  const data = caseStudyCreateSchema.parse(raw);
  const created = await svc.createCaseStudy(data);
  tags([created.slug]);
  return { ok: true as const, id: created.id };
}

export async function updateCaseStudyAction(raw: unknown) {
  await requirePermission("case_studies", "update");
  const data = caseStudyUpdateSchema.parse(raw);
  const existing = await svc.getCaseStudyById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateCaseStudy(data);
  tags([existing.slug, updated.slug]);
  return { ok: true as const };
}

export async function deleteCaseStudyAction(id: string) {
  await requirePermission("case_studies", "delete");
  const existing = await svc.getCaseStudyById(id);
  if (!existing) return { ok: true as const };
  await svc.deleteCaseStudy(id);
  tags([existing.slug]);
  return { ok: true as const };
}
