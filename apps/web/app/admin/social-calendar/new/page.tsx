import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@repo/db";
import { loadZernioSettings } from "@/lib/plugins/zernio-host";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";
import { PostComposer } from "../post-composer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function NewSocialPostPage(props: PageProps) {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "social_calendar", "create")) redirect("/admin/social-calendar");
  const sp = (await props.searchParams) ?? {};
  const [settings, accounts] = await Promise.all([
    loadZernioSettings(),
    prisma.zernioSocialAccount.findMany({
      where: { disconnectedAt: null },
      select: { zernioAccountId: true, platform: true, username: true, displayName: true },
    }),
  ]);
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : "";

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b pb-6">
        <Link href="/admin/social-calendar" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to calendar
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">New social post</h1>
      </div>
      {typeof sp.error === "string" ? <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</p> : null}
      <PostComposer
        accounts={accounts}
        timezone={settings.timezone}
        disabled={false}
        values={{
          title: "",
          content: "",
          mediaUrls: [],
          targetIds: accounts.filter((a) => a.platform === "googlebusiness").map((a) => a.zernioAccountId),
          options: {},
          scheduledForLocal: date ? `${date}T10:00` : "",
        }}
      />
    </div>
  );
}
