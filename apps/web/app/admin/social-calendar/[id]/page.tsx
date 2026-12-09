import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@repo/db";
import { zernioPlatformLabel, type ZernioPostResult } from "@peanutsquare/plugin-zernio/server";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadZernioSettings } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import {
  asStatus,
  EDITABLE_STATUSES,
  parseMedia,
  parseOptions,
  parseTargets,
  STATUS_CLASS,
  STATUS_LABEL,
} from "@/modules/social-calendar/social-post-service";
import { formatInTz, localInputValue } from "@/modules/social-calendar/tz";
import {
  approveAndScheduleAction,
  cancelScheduledAction,
  deleteSocialPostAction,
  refreshFromZernioAction,
  sendBackToDraftAction,
  submitSocialPostAction,
} from "../actions";
import { PostComposer } from "../post-composer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SocialPostPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "social_calendar", "view")) redirect("/admin");
  const { id } = await props.params;
  const sp = (await props.searchParams) ?? {};
  const [post, settings, accounts] = await Promise.all([
    prisma.socialPost.findUnique({ where: { id } }),
    loadZernioSettings(),
    prisma.zernioSocialAccount.findMany({
      where: { disconnectedAt: null },
      select: { zernioAccountId: true, platform: true, username: true, displayName: true },
    }),
  ]);
  if (!post) notFound();

  const status = asStatus(post.status);
  const tz = post.timezone || settings.timezone;
  const targets = parseTargets(post.targets);
  const can = (m: string, a: string) => contextHasPermission(ctx, m, a);
  const canEdit = can("social_calendar", "update") && EDITABLE_STATUSES.has(status);
  const canApprove = settings.requireApproval ? can("social_approvals", "update") : can("social_calendar", "update");
  const scheduleFrom = settings.requireApproval ? ["PENDING_APPROVAL", "APPROVED"] : ["DRAFT", "PENDING_APPROVAL", "APPROVED"];
  const result = (post.result ?? null) as ZernioPostResult | null;
  const [approver, author] = await Promise.all([
    post.approvedById ? prisma.user.findUnique({ where: { id: post.approvedById }, select: { name: true } }) : null,
    post.createdById ? prisma.user.findUnique({ where: { id: post.createdById }, select: { name: true } }) : null,
  ]);
  const Hidden = () => <input type="hidden" name="id" value={post.id} />;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/social-calendar" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to calendar
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{post.title || "Social post"}</h1>
          <span className={cn("rounded px-2 py-0.5 text-xs", STATUS_CLASS[status])}>{STATUS_LABEL[status]}</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {post.scheduledFor ? `Publishes ${formatInTz(post.scheduledFor, tz, { dateStyle: "medium", timeStyle: "short" })} (${tz})` : "No date yet"}
          {targets.length ? ` · ${targets.map((t) => zernioPlatformLabel(t.platform).split(" (")[0]).join(", ")}` : ""}
          {author?.name ? ` · Drafted by ${author.name}` : ""}
          {approver?.name && post.approvedAt ? ` · Approved by ${approver.name}` : ""}
        </p>
      </div>

      {typeof sp.ok === "string" ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p> : null}
      {typeof sp.error === "string" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}
      {post.lastError ? <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{post.lastError}</p> : null}

      <section className="flex flex-wrap items-start gap-2 rounded-lg border bg-card p-4">
        {status === "DRAFT" && settings.requireApproval && can("social_calendar", "update") ? (
          <form action={submitSocialPostAction}>
            <Hidden />
            <Button type="submit">Send for approval</Button>
          </form>
        ) : null}
        {scheduleFrom.includes(status) && canApprove ? (
          <form action={approveAndScheduleAction}>
            <Hidden />
            <Button type="submit">{settings.requireApproval ? "Approve and schedule" : "Schedule in Zernio"}</Button>
          </form>
        ) : null}
        {status === "PENDING_APPROVAL" && can("social_approvals", "update") ? (
          <form action={sendBackToDraftAction} className="flex items-center gap-2">
            <Hidden />
            <Input name="note" placeholder="What should change?" className="w-60" maxLength={500} />
            <Button type="submit" variant="outline">
              Send back
            </Button>
          </form>
        ) : null}
        {post.zernioPostId ? (
          <form action={refreshFromZernioAction}>
            <Hidden />
            <Button type="submit" variant="outline">
              Refresh status
            </Button>
          </form>
        ) : null}
        {status === "SCHEDULED" && can("social_calendar", "delete") ? (
          <form action={cancelScheduledAction}>
            <Hidden />
            <Button type="submit" variant="outline">
              Cancel scheduled post
            </Button>
          </form>
        ) : null}
        {status !== "SCHEDULED" && can("social_calendar", "delete") ? (
          <form action={deleteSocialPostAction} className="ml-auto">
            <Hidden />
            <Button type="submit" variant="ghost" className="text-destructive">
              Delete
            </Button>
          </form>
        ) : null}
        {status === "PENDING_APPROVAL" && !can("social_approvals", "update") ? (
          <p className="text-sm text-muted-foreground">Waiting for someone with approval permission.</p>
        ) : null}
      </section>

      {result?.platforms?.length ? (
        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Zernio result</h2>
          <ul className="space-y-1 text-sm">
            {result.platforms.map((r, i) => (
              <li key={`${r.platform}-${i}`}>
                <span className="font-medium">{zernioPlatformLabel(r.platform)}</span>: {r.status}
                {r.platformPostUrl ? (
                  <>
                    {" · "}
                    <a href={r.platformPostUrl} target="_blank" rel="noreferrer" className="underline">
                      View post
                    </a>
                  </>
                ) : null}
                {r.errorMessage ? <span className="text-red-700"> · {r.errorMessage}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PostComposer
        accounts={accounts}
        timezone={tz}
        disabled={!canEdit}
        values={{
          id: post.id,
          title: post.title ?? "",
          content: post.content,
          mediaUrls: parseMedia(post.mediaUrls),
          targetIds: targets.map((t) => t.zernioAccountId),
          options: parseOptions(post.options),
          scheduledForLocal: post.scheduledFor ? localInputValue(post.scheduledFor, tz) : "",
        }}
      />
    </div>
  );
}
