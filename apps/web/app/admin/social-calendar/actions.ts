"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma, type Prisma } from "@repo/db";
import { getAppOrigin, getZernioClient, loadZernioSettings } from "@/lib/plugins/zernio-host";
import { GBP_MIN_HEIGHT, GBP_MIN_WIDTH, localUploadImageSize } from "@/modules/social-calendar/media";
import { contextHasPermission, getUserPermissionContext, type UserPermissionContext } from "@/lib/rbac";
import {
  asStatus,
  EDITABLE_STATUSES,
  parseMedia,
  parseOptions,
  parsePostForm,
  parseTargets,
  readinessProblems,
  statusFromZernio,
  zernioBody,
} from "@/modules/social-calendar/social-post-service";

const BASE = "/admin/social-calendar";

function back(id: string | null, params: Record<string, string>): never {
  const q = new URLSearchParams(params).toString();
  redirect(`${id ? `${BASE}/${id}` : `${BASE}/new`}${q ? `?${q}` : ""}`);
}

async function need(module: string, action: string, id: string | null): Promise<UserPermissionContext> {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, module, action)) back(id, { error: "You don't have permission to do that." });
  return ctx;
}

function done(id: string, msg: string): never {
  revalidatePath(BASE);
  revalidatePath(`${BASE}/${id}`);
  back(id, { ok: msg });
}

/** Google Business Profile needs the first image to be at least 400x300 (checked for files in this site's /uploads). */
async function gbpImageProblems(targets: { platform: string }[], mediaUrls: string[]): Promise<string[]> {
  if (!targets.some((t) => t.platform === "googlebusiness")) return [];
  const first = mediaUrls.find((u) => !/\.(mp4|mov|m4v|webm)(\?|$)/i.test(u));
  if (!first) return [];
  const size = await localUploadImageSize(first, getAppOrigin());
  if (size && (size.width < GBP_MIN_WIDTH || size.height < GBP_MIN_HEIGHT)) {
    return [`Google Business Profile needs the first image to be at least ${GBP_MIN_WIDTH}x${GBP_MIN_HEIGHT}; this one is ${size.width}x${size.height}.`];
  }
  return [];
}

async function connectedAccounts() {
  return prisma.zernioSocialAccount.findMany({
    where: { disconnectedAt: null },
    select: { zernioAccountId: true, platform: true },
  });
}

/** Create or update a post from the composer. Any edit sends the post back to Draft. */
export async function saveSocialPostAction(formData: FormData) {
  const id = String(formData.get("id") ?? "") || null;
  const ctx = await need("social_calendar", id ? "update" : "create", id);
  const settings = await loadZernioSettings();
  const parsed = parsePostForm(formData, await connectedAccounts(), settings.timezone);
  // Keep what was typed even when something is wrong: save as a draft and show the problems.
  const problems = [...parsed.errors, ...(await gbpImageProblems(parsed.targets, parsed.mediaUrls))];

  const data = {
    title: parsed.title,
    content: parsed.content,
    mediaUrls: parsed.mediaUrls as Prisma.InputJsonValue,
    targets: parsed.targets as unknown as Prisma.InputJsonValue,
    options: parsed.options as unknown as Prisma.InputJsonValue,
    scheduledFor: parsed.scheduledFor,
    timezone: settings.timezone,
    status: "DRAFT",
    approvedById: null,
    approvedAt: null,
    lastError: problems.length ? `Fix before scheduling: ${problems.join(" ")}` : null,
  };
  const msg = (ok: string) => (problems.length ? `${ok} Some fields need fixing before it can be scheduled.` : ok);

  if (id) {
    const existing = await prisma.socialPost.findUnique({ where: { id }, select: { status: true } });
    if (!existing) back(null, { error: "Post not found." });
    if (!EDITABLE_STATUSES.has(existing.status)) back(id, { error: "Scheduled or published posts can't be edited. Cancel it first." });
    await prisma.socialPost.update({ where: { id }, data });
    done(id, msg("Saved as draft."));
  }
  const row = await prisma.socialPost.create({ data: { ...data, createdById: ctx.session.user.id } });
  done(row.id, msg("Draft created."));
}

export async function submitSocialPostAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await need("social_calendar", "update", id);
  const post = await prisma.socialPost.findUnique({ where: { id } });
  if (!post) back(null, { error: "Post not found." });
  if (post.status !== "DRAFT") back(id, { error: "Only drafts can be sent for approval." });
  const problems = readinessProblems({
    content: post.content,
    mediaUrls: parseMedia(post.mediaUrls),
    targets: parseTargets(post.targets),
    options: parseOptions(post.options),
    scheduledFor: post.scheduledFor,
  });
  problems.push(...(await gbpImageProblems(parseTargets(post.targets), parseMedia(post.mediaUrls))));
  if (problems.length) back(id, { error: problems.join(" ") });
  await prisma.socialPost.update({ where: { id }, data: { status: "PENDING_APPROVAL", lastError: null } });
  done(id, "Sent for approval.");
}

/** Approve (when required) and schedule the post in Zernio. */
export async function approveAndScheduleAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const settings = await loadZernioSettings();
  const ctx = settings.requireApproval
    ? await need("social_approvals", "update", id)
    : await need("social_calendar", "update", id);
  const post = await prisma.socialPost.findUnique({ where: { id } });
  if (!post) back(null, { error: "Post not found." });
  const allowedFrom = settings.requireApproval ? ["PENDING_APPROVAL", "APPROVED"] : ["DRAFT", "PENDING_APPROVAL", "APPROVED"];
  if (!allowedFrom.includes(post.status)) back(id, { error: "This post isn't waiting to be scheduled." });

  const targets = parseTargets(post.targets);
  const live = new Set((await connectedAccounts()).map((a) => a.zernioAccountId));
  const gone = targets.filter((t) => !live.has(t.zernioAccountId));
  if (gone.length) back(id, { error: "A selected channel is no longer connected. Edit the post and pick channels again." });

  const p = {
    id: post.id,
    content: post.content,
    mediaUrls: parseMedia(post.mediaUrls),
    targets,
    options: parseOptions(post.options),
    scheduledFor: post.scheduledFor,
    timezone: post.timezone,
  };
  const problems = readinessProblems(p);
  problems.push(...(await gbpImageProblems(p.targets, p.mediaUrls)));
  if (problems.length || !p.scheduledFor) back(id, { error: problems.join(" ") || "Pick a date and time." });

  const approval = { approvedById: ctx.session.user.id, approvedAt: new Date() };
  try {
    const client = await getZernioClient();
    const result = await client.createPost(zernioBody({ ...p, scheduledFor: p.scheduledFor }));
    await prisma.socialPost.update({
      where: { id },
      data: {
        ...approval,
        status: statusFromZernio(result),
        zernioPostId: result.id || null,
        result: result as unknown as Prisma.InputJsonValue,
        lastError: null,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Zernio request failed";
    await prisma.socialPost.update({ where: { id }, data: { ...approval, status: "APPROVED", lastError: msg.slice(0, 2000) } });
    back(id, { error: `Approved, but Zernio didn't accept it: ${msg}` });
  }
  done(id, "Approved and scheduled in Zernio.");
}

export async function sendBackToDraftAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await need("social_approvals", "update", id);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const post = await prisma.socialPost.findUnique({ where: { id }, select: { status: true } });
  if (!post || post.status !== "PENDING_APPROVAL") back(id, { error: "Only posts waiting for approval can be sent back." });
  await prisma.socialPost.update({
    where: { id },
    data: { status: "DRAFT", lastError: note ? `Sent back by approver: ${note}` : "Sent back by approver." },
  });
  done(id, "Sent back to draft.");
}

/** Removes a scheduled post from Zernio so it won't publish. */
export async function cancelScheduledAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await need("social_calendar", "delete", id);
  const post = await prisma.socialPost.findUnique({ where: { id } });
  if (!post) back(null, { error: "Post not found." });
  if (asStatus(post.status) !== "SCHEDULED") back(id, { error: "Only scheduled posts can be cancelled." });
  try {
    if (post.zernioPostId) await (await getZernioClient()).deletePost(post.zernioPostId);
  } catch (e) {
    back(id, { error: e instanceof Error ? e.message : "Zernio request failed" });
  }
  await prisma.socialPost.update({ where: { id }, data: { status: "CANCELLED", zernioPostId: null } });
  done(id, "Removed from Zernio. The post won't publish.");
}

export async function refreshFromZernioAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await need("social_calendar", "view", id);
  const post = await prisma.socialPost.findUnique({ where: { id } });
  if (!post?.zernioPostId) back(id, { error: "This post isn't in Zernio yet." });
  try {
    const r = await (await getZernioClient()).getPost(post.zernioPostId);
    const failed = r.platforms.filter((x) => x.errorMessage).map((x) => `${x.platform}: ${x.errorMessage}`);
    await prisma.socialPost.update({
      where: { id },
      data: {
        status: statusFromZernio(r),
        result: r as unknown as Prisma.InputJsonValue,
        lastError: failed.length ? failed.join("; ").slice(0, 2000) : null,
      },
    });
  } catch (e) {
    back(id, { error: e instanceof Error ? e.message : "Zernio request failed" });
  }
  done(id, "Status refreshed from Zernio.");
}

export async function deleteSocialPostAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await need("social_calendar", "delete", id);
  const post = await prisma.socialPost.findUnique({ where: { id }, select: { status: true } });
  if (!post) back(null, { error: "Post not found." });
  if (post.status === "SCHEDULED") back(id, { error: "Cancel the scheduled post first." });
  await prisma.socialPost.delete({ where: { id } });
  revalidatePath(BASE);
  redirect(`${BASE}?deleted=1`);
}
