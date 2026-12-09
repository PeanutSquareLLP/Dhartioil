"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { AdminCategoryRow, PopularTagRow } from "./post.service";
import { CATEGORY_NAME_RULE, categoryNameError } from "@/modules/taxonomy/category-name";
import { createCategoryInlineAction } from "@/modules/taxonomy/taxonomy.actions";
import { publishCategoryCatalogChange, useLiveCategoryCatalog } from "@/modules/taxonomy/use-live-category-catalog";
import type { AdminCategoryListRow } from "@/modules/taxonomy/taxonomy.service";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ChevronDown, Plus, Search } from "lucide-react";

export type CategoryTreeNode = AdminCategoryRow & { children: CategoryTreeNode[] };

function buildCategoryTree(flat: AdminCategoryRow[]): CategoryTreeNode[] {
  const byId = new Map<string, CategoryTreeNode>();
  for (const c of flat) {
    byId.set(c.id, { ...c, children: [] });
  }
  const roots: CategoryTreeNode[] = [];
  for (const c of flat) {
    const node = byId.get(c.id)!;
    if (c.parentId && byId.has(c.parentId)) {
      byId.get(c.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortTree = (nodes: CategoryTreeNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    for (const n of nodes) sortTree(n.children);
  };
  sortTree(roots);
  return roots;
}

function filterTree(nodes: CategoryTreeNode[], q: string): CategoryTreeNode[] {
  if (!q.trim()) return nodes;
  const needle = q.trim().toLowerCase();
  const walk = (n: CategoryTreeNode): CategoryTreeNode | null => {
    const nameHit = n.name.toLowerCase().includes(needle);
    const kids = n.children.map(walk).filter((x): x is CategoryTreeNode => x !== null);
    if (nameHit || kids.length > 0) return { ...n, children: kids };
    return null;
  };
  return nodes.map(walk).filter((x): x is CategoryTreeNode => x !== null);
}

function CategoryRow({
  node,
  depth,
  selected,
  onToggle,
}: {
  node: CategoryTreeNode;
  depth: number;
  selected: Set<string>;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const checked = selected.has(node.id);
  const pad = 8 + depth * 14;
  return (
    <div className="space-y-0.5">
      <label
        className="flex cursor-pointer items-center gap-2 rounded-sm py-1 text-sm hover:bg-muted/60"
        style={{ paddingLeft: pad }}
      >
        <input
          type="checkbox"
          className="rounded border-input"
          checked={checked}
          onChange={(e) => onToggle(node.id, e.target.checked)}
        />
        <span>{node.name}</span>
      </label>
      {node.children.map((ch) => (
        <CategoryRow key={ch.id} node={ch} depth={depth + 1} selected={selected} onToggle={onToggle} />
      ))}
    </div>
  );
}

type CategoryFieldsProps = {
  categories: AdminCategoryRow[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
};

function toCatalogRows(categories: AdminCategoryRow[]): AdminCategoryListRow[] {
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    parentId: category.parentId,
    parentName: null,
    postCount: 0,
    childCount: 0,
  }));
}

export function CategoryMultiSelect({ categories, selectedIds, onChange }: CategoryFieldsProps) {
  const { categories: catalog, fetchedAt, refresh } = useLiveCategoryCatalog(toCatalogRows(categories));
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [created, setCreated] = useState<AdminCategoryRow[]>([]);
  const [createdStamp, setCreatedStamp] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [parentId, setParentId] = useState("");
  const [pending, startTransition] = useTransition();

  const allCategories = useMemo(() => {
    const byId = new Map<string, AdminCategoryRow>();
    for (const row of catalog) {
      byId.set(row.id, { id: row.id, name: row.name, slug: row.slug, parentId: row.parentId });
    }
    if (fetchedAt < createdStamp) {
      for (const category of created) {
        if (!byId.has(category.id)) byId.set(category.id, category);
      }
    }
    return [...byId.values()];
  }, [catalog, created, createdStamp, fetchedAt]);

  useEffect(() => {
    if (fetchedAt < createdStamp) return;
    setCreated((current) => (current.length === 0 ? current : []));
  }, [fetchedAt, createdStamp]);

  useEffect(() => {
    const liveIds = new Set(allCategories.map((category) => category.id));
    const next = selectedIds.filter((id) => liveIds.has(id));
    if (next.length !== selectedIds.length) onChange(next);
  }, [allCategories, onChange, selectedIds]);

  useEffect(() => {
    if (parentId && !allCategories.some((category) => category.id === parentId)) setParentId("");
  }, [allCategories, parentId]);
  const tree = useMemo(() => buildCategoryTree(allCategories), [allCategories]);
  const filtered = useMemo(() => filterTree(tree, search), [tree, search]);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const parentOptions = useMemo(
    () => [...allCategories].sort((a, b) => a.name.localeCompare(b.name)),
    [allCategories],
  );

  const toggle = (id: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    onChange([...next]);
  };

  const startAdding = () => {
    setDraftName(search.trim());
    setParentId("");
    setAdding(true);
  };

  const cancelAdding = () => {
    setAdding(false);
    setDraftName("");
    setParentId("");
  };

  const trimmedName = draftName.trim();
  const nameError = trimmedName ? categoryNameError(trimmedName) : null;

  const createCategory = () => {
    if (!trimmedName || nameError) return;
    startTransition(async () => {
      const row = await runWithAdminToast({ success: "Category created" }, () =>
        createCategoryInlineAction({ name: trimmedName, parentId: parentId || null }),
      );
      if (!row) return;
      setCreated((current) => [...current, row]);
      setCreatedStamp(Date.now());
      publishCategoryCatalogChange();
      refresh();
      if (!selectedIds.includes(row.id)) onChange([...selectedIds, row.id]);
      setSearch("");
      cancelAdding();
    });
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md border bg-muted/15 px-3 py-2 text-left text-sm font-semibold hover:bg-muted/30">
        Categories
        <ChevronDown className={cn("h-4 w-4 transition-transform", open ? "rotate-180" : "")} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <div className="relative mb-2">
          <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search categories"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="max-h-52 overflow-y-auto rounded-md border bg-background p-2">
          {filtered.length === 0 ? (
            <p className="py-2 text-center text-sm text-muted-foreground">No categories match.</p>
          ) : (
            filtered.map((n) => <CategoryRow key={n.id} node={n} depth={0} selected={selected} onToggle={toggle} />)
          )}
        </div>
        {adding ? (
          <div className="mt-3 space-y-3 rounded-md border bg-muted/20 p-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-category-name">New category</Label>
              <Input
                id="new-category-name"
                value={draftName}
                placeholder="Category_name"
                autoFocus
                disabled={pending}
                aria-invalid={nameError ? true : undefined}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    createCategory();
                  }
                }}
              />
              <p className={nameError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{nameError ?? CATEGORY_NAME_RULE}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-category-parent">Parent</Label>
              <div className="relative">
                <select
                  id="new-category-parent"
                  className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 pr-8 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  value={parentId}
                  disabled={pending}
                  onChange={(e) => setParentId(e.target.value)}
                >
                  <option value="">None</option>
                  {parentOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
            <div className="flex gap-2 pt-0.5">
              <Button type="button" size="sm" disabled={pending || !trimmedName || Boolean(nameError)} onClick={createCategory}>
                {pending ? "Adding…" : "Add category"}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={pending} onClick={cancelAdding}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button type="button" variant="outline" size="sm" className="mt-3 h-9 w-full text-sm" onClick={startAdding}>
            <Plus className="h-4 w-4" />
            Add new category
          </Button>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

type TagFieldProps = {
  tags: string[];
  onChange: (tags: string[]) => void;
  popularTags?: PopularTagRow[];
};

export function TagMultiInput({ tags, onChange, popularTags }: TagFieldProps) {
  const [draft, setDraft] = useState("");

  const commitDraft = () => {
    const parts = draft
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const merged = [...new Set([...tags, ...parts])];
    onChange(merged);
    setDraft("");
  };

  return (
    <Collapsible defaultOpen className="space-y-2">
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md border bg-muted/15 px-3 py-2 text-left text-sm font-semibold hover:bg-muted/30">
        Tags
        <ChevronDown className="h-4 w-4 rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pt-1">
        <Label className="text-xs uppercase text-muted-foreground">Add tags</Label>
        <Input
          placeholder="Separate with commas or Enter"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitDraft();
            }
          }}
          onBlur={() => commitDraft()}
        />
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <button
                key={t}
                type="button"
                className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary hover:bg-primary/20"
                onClick={() => onChange(tags.filter((x) => x !== t))}
                title="Remove"
              >
                {t} ×
              </button>
            ))}
          </div>
        ) : null}
        {popularTags && popularTags.length > 0 ? (
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Most used</div>
            <div className="flex flex-wrap gap-1">
              {popularTags.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  className="text-xs text-primary underline-offset-2 hover:underline"
                  onClick={() => {
                    if (!tags.includes(pt.name)) onChange([...tags, pt.name]);
                  }}
                >
                  {pt.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
