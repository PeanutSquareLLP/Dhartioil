import Link from "next/link";
import { PublishStatus } from "@repo/db";
import { requireAdmin } from "@/lib/require-admin";
import { Button } from "@/components/ui/button";
import { AdminKnowledgeTable } from "@/modules/knowledge/admin-knowledge-table";
import { listKnowledgeArticlesAdmin, listKnowledgeTaxonomyOptions } from "@/modules/knowledge/knowledge.service";

type Search = Record<string, string | string[] | undefined>;

function pick(sp: Search, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

type PageProps = {
  searchParams?: Promise<Search>;
};

export default async function AdminKnowledgePage(props: PageProps) {
  await requireAdmin();
  const raw = (await props.searchParams) ?? {};
  const appId = pick(raw, "app");
  const sectionId = pick(raw, "section");
  const q = pick(raw, "q");
  const statusRaw = pick(raw, "status");
  const status =
    statusRaw && Object.values(PublishStatus).includes(statusRaw as PublishStatus)
      ? (statusRaw as PublishStatus)
      : undefined;

  const [{ apps, sections }, rows] = await Promise.all([
    listKnowledgeTaxonomyOptions(),
    listKnowledgeArticlesAdmin({ appId, sectionId, status, q }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge</h1>
          <p className="text-sm text-muted-foreground">SAS knowledge base articles with apps and sections.</p>
        </div>
        <Button asChild>
          <Link href="/admin/knowledge/new">New article</Link>
        </Button>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground" htmlFor="q">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q ?? ""}
            className="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
            placeholder="Title or slug"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground" htmlFor="app">
            App
          </label>
          <select
            id="app"
            name="app"
            defaultValue={appId ?? ""}
            className="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">All</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground" htmlFor="section">
            Section
          </label>
          <select
            id="section"
            name="section"
            defaultValue={sectionId ?? ""}
            className="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">All</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground" htmlFor="status">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status ?? ""}
            className="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">All</option>
            <option value={PublishStatus.DRAFT}>Draft</option>
            <option value={PublishStatus.PUBLISHED}>Published</option>
            <option value={PublishStatus.ARCHIVED}>Archived</option>
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      <AdminKnowledgeTable rows={rows} />
    </div>
  );
}
