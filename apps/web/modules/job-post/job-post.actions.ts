"use server";

import { PublishStatus } from "@repo/db";
import { after } from "next/server";
import { z } from "zod";

import { notifyGoogleIndexing } from "@/lib/plugins/google-jobs-host";

import { requirePermission } from "@/lib/rbac";
import { revalidateTags } from "@/lib/revalidate";
import { jobPostCreateSchema, jobPostUpdateSchema } from "./job-post.schema";
import * as svc from "./job-post.service";

function tags(slugs: string[]) {
  revalidateTags(["job-posts", ...slugs.filter(Boolean).map((s) => `job-post:${s}`)]);
}

/**
 * Tell Google (Indexing API, when the google-jobs plugin has it on) that job
 * URLs changed. Runs after the response, so it never blocks or fails a save.
 */
function notifyGoogle(before: { slug: string; status: string } | null, after_: { slug: string; status: string } | null) {
  const jobs: { slug: string; type: "URL_UPDATED" | "URL_DELETED" }[] = [];
  const wasLive = before?.status === PublishStatus.PUBLISHED;
  const isLive = after_?.status === PublishStatus.PUBLISHED;
  if (isLive && after_) jobs.push({ slug: after_.slug, type: "URL_UPDATED" });
  if (wasLive && before && (!isLive || before.slug !== after_?.slug)) jobs.push({ slug: before.slug, type: "URL_DELETED" });
  if (!jobs.length) return;
  try {
    after(async () => {
      for (const j of jobs) await notifyGoogleIndexing(j.slug, j.type);
    });
  } catch (e) {
    console.error("[google-jobs] could not schedule Indexing API notification", e);
  }
}

const statusSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(PublishStatus),
});

export async function createJobPostAction(raw: unknown) {
  await requirePermission("job_posts", "create");
  const data = jobPostCreateSchema.parse(raw);
  const created = await svc.createJobPost(data);
  tags([created.slug]);
  notifyGoogle(null, created);
  return { ok: true as const, id: created.id };
}

export async function updateJobPostAction(raw: unknown) {
  await requirePermission("job_posts", "update");
  const data = jobPostUpdateSchema.parse(raw);
  const existing = await svc.getJobPostById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateJobPost(data);
  tags([existing.slug, updated.slug]);
  notifyGoogle(existing, updated);
  return { ok: true as const };
}

export async function setJobPostStatusAction(raw: unknown) {
  await requirePermission("job_posts", "update");
  const data = statusSchema.parse(raw);
  const existing = await svc.getJobPostById(data.id);
  if (!existing) throw new Error("Not found");
  const updated = await svc.updateJobPostStatus(data.id, data.status);
  tags([existing.slug, updated.slug]);
  notifyGoogle(existing, updated);
  return { ok: true as const, status: updated.status };
}

export async function deleteJobPostAction(id: string) {
  await requirePermission("job_posts", "delete");
  const existing = await svc.getJobPostById(id);
  if (!existing) return { ok: true as const };
  await svc.deleteJobPost(id);
  tags([existing.slug]);
  notifyGoogle(existing, null);
  return { ok: true as const };
}
