"use client";

import type { Editor } from "@tiptap/core";
import type { JsonLdBlock } from "@repo/seo-workbench";
import type { Control, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { Controller } from "react-hook-form";
import { useEffect, useMemo, useRef, useState } from "react";
import { PostRevisionKind } from "@repo/db";
import type { AdminCategoryRow, PopularTagRow } from "./post.service";
import type { PostRevisionListItem } from "./post-revision.service";
import { PostStatusVisibilityPanel } from "./post-status-visibility";
import { CategoryMultiSelect, TagMultiInput } from "./category-fields";
import { BlockTypographyPanel } from "./editor/block-typography-panel";
import { ImageBlockPanel } from "./editor/image-block-panel";
import type { PostFormValues } from "./post.schema";
import type { AnalyzeInput, CheckSection, SchemaDocument, SeoDocument } from "@repo/seo-workbench";
import { extractImages, parseSchemaDocument, schemaDocumentSchema } from "@repo/seo-workbench";
import { ChecklistAccordion } from "@/components/editor-shell/checklist-accordion";
import { FocusKeywordSection } from "@/components/editor-shell/focus-keyword-section";
import { SchemaBlockJsonDialog } from "@/components/editor-shell/schema-block-json-dialog";
import { SchemaGeneratorModal } from "@/components/editor-shell/schema-generator-modal";
import { SeoSocialPanel } from "@/components/editor-shell/seo-social-panel";
import { SidebarTabs } from "@/components/editor-shell/sidebar-tabs";
import { MediaLibraryImageField } from "@/components/media-library";
import { SnippetPreviewModal } from "@/components/editor-shell/snippet-preview-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Blocks, Braces, FileText, Gauge, Pencil, Settings2, Share2, SlidersHorizontal, Trash2 } from "lucide-react";

export type WorkbenchSidebarTab = "post" | "block" | "seo";

export type SeoWorkbenchSubTab = "general" | "social" | "schema" | "advanced";

type Props = {
  tab: WorkbenchSidebarTab;
  onTabChange: (t: WorkbenchSidebarTab) => void;
  categories: AdminCategoryRow[];
  popularTags?: PopularTagRow[];
  editor: Editor | null;
  slugFollowsTitle: boolean;
  onSlugManualEdit: () => void;
  onRegenerateSlugFromTitle: () => void;
  control: Control<PostFormValues>;
  register: UseFormRegister<PostFormValues>;
  setValue: UseFormSetValue<PostFormValues>;
  postId?: string;
  initialRevisions?: PostRevisionListItem[];
  onRestoreRevision?: (revisionId: string) => void | Promise<void>;
  restoreRevisionPending?: boolean;
  seo: SeoDocument;
  onSeoChange: (next: SeoDocument) => void;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  siteBase: string;
  siteHost?: string;
  featuredImageUrl: string;
  sections: CheckSection[];
  sectionBadges: Record<CheckSection["id"], "good" | "errors" | "mixed">;
  snippetOpen: boolean;
  onSnippetOpenChange: (o: boolean) => void;
  schema: unknown;
  onSchemaChange: (next: unknown) => void;
  onContentAi?: () => void;
  contentAiDisabled?: boolean;
  onInsertFeaturedImage?: (url: string) => void;
  /** Resolved `alt` from media library keyed by exact `img` `src` (for Image SEO when HTML omits alt). */
  mediaAltByUrl?: Record<string, string>;
};

export function PostWorkbenchSidebar({
  tab,
  onTabChange,
  categories,
  popularTags,
  editor,
  slugFollowsTitle,
  onSlugManualEdit,
  onRegenerateSlugFromTitle,
  control,
  register,
  setValue,
  postId,
  initialRevisions = [],
  onRestoreRevision,
  restoreRevisionPending = false,
  seo,
  onSeoChange,
  title,
  slug,
  excerpt,
  contentHtml,
  siteBase,
  siteHost,
  featuredImageUrl,
  sections,
  sectionBadges,
  snippetOpen,
  onSnippetOpenChange,
  schema,
  onSchemaChange,
  onContentAi,
  contentAiDisabled,
  onInsertFeaturedImage,
  mediaAltByUrl = {},
}: Props) {
  const imgs = extractImages(contentHtml);
  const [seoSubTab, setSeoSubTab] = useState<SeoWorkbenchSubTab>("general");
  const [schemaGenOpen, setSchemaGenOpen] = useState(false);
  const [blockEdit, setBlockEdit] = useState<JsonLdBlock | null>(null);
  const [advancedJsonDraft, setAdvancedJsonDraft] = useState("{}");
  const [advancedErr, setAdvancedErr] = useState("");
  const prevSeoSubRef = useRef<SeoWorkbenchSubTab>("general");

  const analyzeInput: AnalyzeInput = useMemo(
    () => ({
      title,
      slug,
      excerpt,
      contentHtml,
      seo,
      siteHost,
      featuredImageUrl: featuredImageUrl?.trim() || undefined,
      mediaAltByUrl: Object.keys(mediaAltByUrl).length ? mediaAltByUrl : undefined,
    }),
    [title, slug, excerpt, contentHtml, seo, siteHost, featuredImageUrl, mediaAltByUrl],
  );

  const schemaDoc = useMemo(() => parseSchemaDocument(schema), [schema]);

  const templateContext = useMemo(
    () => ({
      title,
      slug,
      siteBase,
      excerpt,
      featuredImageUrl,
      authorName: null as string | null,
    }),
    [title, slug, siteBase, excerpt, featuredImageUrl],
  );

  useEffect(() => {
    if (tab !== "seo") setSeoSubTab("general");
  }, [tab]);

  useEffect(() => {
    const entered = seoSubTab === "advanced" && prevSeoSubRef.current !== "advanced";
    if (entered) {
      try {
        setAdvancedJsonDraft(JSON.stringify(schema ?? {}, null, 2));
      } catch {
        setAdvancedJsonDraft("{}");
      }
      setAdvancedErr("");
    }
    prevSeoSubRef.current = seoSubTab;
  }, [seoSubTab, schema]);

  const flushAdvancedJson = () => {
    setAdvancedErr("");
    try {
      const parsed = JSON.parse(advancedJsonDraft.trim() || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setAdvancedErr("Root value must be a JSON object.");
        return;
      }
      const sc = schemaDocumentSchema.safeParse(parsed);
      if (sc.success) {
        onSchemaChange(sc.data);
        setAdvancedErr("");
        return;
      }
      onSchemaChange(parsed);
      setAdvancedErr("Saved as raw JSON. Prefer { graph: [...], customJsonLd?: {...} } for structured blocks.");
    } catch {
      setAdvancedErr("Invalid JSON.");
    }
  };

  const removeGraphBlock = (id: string) => {
    const doc = parseSchemaDocument(schema);
    onSchemaChange({
      ...doc,
      graph: (doc.graph ?? []).filter((b) => b.id !== id),
    });
  };

  const saveEditedBlock = (data: Record<string, unknown>) => {
    if (!blockEdit) return;
    const doc = parseSchemaDocument(schema);
    onSchemaChange({
      ...doc,
      graph: (doc.graph ?? []).map((b) => (b.id === blockEdit.id ? { ...b, data } : b)),
    });
    setBlockEdit(null);
  };

  const clearCustomJsonLd = () => {
    const doc = parseSchemaDocument(schema);
    const next: SchemaDocument = { ...doc };
    delete next.customJsonLd;
    onSchemaChange(next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex items-center justify-between border-b px-2 py-2">
        <span className="text-base font-semibold">Workbench</span>
      </div>
      <SidebarTabs
        active={tab}
        onChange={(id) => onTabChange(id as WorkbenchSidebarTab)}
        tabs={[
          { id: "post", label: "Post", icon: <FileText className="h-4 w-4" /> },
          { id: "block", label: "Block", icon: <Blocks className="h-4 w-4" /> },
          { id: "seo", label: "SEO", icon: <Gauge className="h-4 w-4" /> },
        ]}
      />

      {tab === "post" ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
          <PostStatusVisibilityPanel control={control} setValue={setValue} register={register} />

          {postId ? (
            <details className="rounded-md border bg-muted/20 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium">Revisions</summary>
              <div className="mt-2 space-y-2">
                {initialRevisions.find((r) => r.kind === PostRevisionKind.AUTOSAVE) ? (
                  <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                    Autosaved{" "}
                    {new Date(
                      initialRevisions.find((r) => r.kind === PostRevisionKind.AUTOSAVE)!.createdAt,
                    ).toLocaleString()}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">No autosave snapshot yet.</p>
                )}
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
                  {initialRevisions
                    .filter((r) => r.kind === PostRevisionKind.MANUAL)
                    .map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 rounded border bg-background px-2 py-1">
                        <span className="truncate text-muted-foreground" suppressHydrationWarning>
                          {new Date(r.createdAt).toLocaleString()}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 shrink-0 px-2 text-xs"
                          disabled={restoreRevisionPending}
                          onClick={() => void onRestoreRevision?.(r.id)}
                        >
                          Restore
                        </Button>
                      </li>
                    ))}
                </ul>
                {initialRevisions.filter((r) => r.kind === PostRevisionKind.MANUAL).length === 0 ? (
                  <p className="text-xs text-muted-foreground">Manual revisions appear after each save.</p>
                ) : null}
              </div>
            </details>
          ) : null}

          <div className="space-y-2">
            <Controller
              name="featuredImageUrl"
              control={control}
              render={({ field }) => (
                <MediaLibraryImageField
                  id="wb-featured-url"
                  label="Featured image"
                  name={field.name}
                  inputRef={field.ref}
                  value={field.value ?? ""}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  siteBase={siteBase}
                  onPicked={onInsertFeaturedImage}
                />
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="wb-excerpt">Excerpt</Label>
            <Controller
              name="excerpt"
              control={control}
              render={({ field }) => <Input id="wb-excerpt" {...field} value={field.value ?? ""} />}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="wb-slug">Slug</Label>
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onRegenerateSlugFromTitle}>
                Sync from title
              </Button>
            </div>
            <Controller
              name="slug"
              control={control}
              render={({ field }) => (
                <Input id="wb-slug" {...field} value={field.value ?? ""} onFocus={() => onSlugManualEdit()} />
              )}
            />
            {slugFollowsTitle ? (
              <p className="text-xs text-muted-foreground">Updates automatically from the title when unchanged.</p>
            ) : (
              <p className="text-xs text-muted-foreground">Edited manually — use “Sync from title” to follow the title again.</p>
            )}
          </div>

          <Controller
            name="categoryIds"
            control={control}
            render={({ field }) => (
              <CategoryMultiSelect categories={categories} selectedIds={field.value ?? []} onChange={field.onChange} />
            )}
          />

          <Controller
            name="tags"
            control={control}
            render={({ field }) => (
              <TagMultiInput tags={field.value ?? []} onChange={field.onChange} popularTags={popularTags} />
            )}
          />
        </div>
      ) : tab === "block" ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
          <ImageBlockPanel editor={editor} />
          <BlockTypographyPanel editor={editor} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <SidebarTabs
            active={seoSubTab}
            onChange={(id) => setSeoSubTab(id as SeoWorkbenchSubTab)}
            tabs={[
              { id: "general", label: "General", icon: <Settings2 className="h-4 w-4" /> },
              { id: "social", label: "Social", icon: <Share2 className="h-4 w-4" /> },
              { id: "schema", label: "Schema", icon: <Braces className="h-4 w-4" /> },
              { id: "advanced", label: "Advanced", icon: <SlidersHorizontal className="h-4 w-4" /> },
            ]}
          />
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
            {seoSubTab === "general" ? (
              <>
                <div className="rounded-md border bg-muted/20 p-3 text-sm">
                  <div className="mb-1 truncate text-muted-foreground">
                    {siteBase ? `${siteBase.replace(/\/$/, "")}/blog/${slug || "…"}` : `/blog/${slug || "…"}`}
                  </div>
                  <div className="line-clamp-2 font-medium text-[#1a0dab]">{seo.title?.trim() || title || "SEO title"}</div>
                  <div className="line-clamp-3 text-muted-foreground">{seo.description?.trim() || "Meta description…"}</div>
                  <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => onSnippetOpenChange(true)}>
                    Edit snippet
                  </Button>
                </div>

                <FocusKeywordSection
                  seo={seo}
                  onSeoChange={onSeoChange}
                  analyzeInput={analyzeInput}
                  onContentAi={onContentAi}
                  contentAiDisabled={contentAiDisabled}
                />
                <div className="space-y-2">
                  <Label htmlFor="wb-entity" className="text-sm">
                    Primary entity (GEO)
                  </Label>
                  <Input
                    id="wb-entity"
                    value={seo.primaryEntity ?? ""}
                    onChange={(e) => onSeoChange({ ...seo, primaryEntity: e.target.value })}
                    placeholder="Brand or product name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wb-canonical">Canonical URL</Label>
                  <Input
                    id="wb-canonical"
                    value={seo.canonicalUrl ?? ""}
                    onChange={(e) => onSeoChange({ ...seo, canonicalUrl: e.target.value })}
                    placeholder="https://…"
                  />
                </div>

                <div className="border-t pt-2">
                  <div className="mb-2 text-sm font-semibold">Image SEO</div>
                  {imgs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No images in content.</p>
                  ) : (
                    <ul className="max-h-40 space-y-2 overflow-y-auto text-sm">
                      {imgs.map((im) => {
                        const resolved = im.alt.trim() || mediaAltByUrl[im.src]?.trim() || "";
                        return (
                          <li key={im.src} className="truncate rounded border bg-muted/30 px-2 py-1">
                            <span className={resolved ? "text-emerald-700" : "text-destructive"}>{resolved ? "✓" : "✕"}</span>{" "}
                            {resolved || "(missing alt)"}
                            {!im.alt.trim() && mediaAltByUrl[im.src]?.trim() ? (
                              <span className="text-xs text-muted-foreground"> (from media library)</span>
                            ) : null}{" "}
                            — <span className="text-muted-foreground">{im.src.slice(0, 48)}…</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="border-t pt-1">
                  {sections.map((section) => (
                    <ChecklistAccordion
                      key={section.id}
                      section={section}
                      badge={sectionBadges[section.id]}
                      defaultOpen={section.id === "basic"}
                    />
                  ))}
                </div>
              </>
            ) : seoSubTab === "social" ? (
              <SeoSocialPanel
                variant="sidebar"
                seo={seo}
                onChange={onSeoChange}
                siteBase={siteBase}
                documentTitle={title}
                slug={slug}
              />
            ) : seoSubTab === "schema" ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Configure structured data for rich results. See{" "}
                  <a
                    href="https://rankmath.com/kb/rich-snippets/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Rank Math: Schema &amp; rich snippets
                  </a>{" "}
                  for field guidance.
                </p>

                <div className="space-y-2">
                  <div className="text-sm font-semibold">Schema in use</div>
                  {(schemaDoc.graph ?? []).length === 0 && !schemaDoc.customJsonLd ? (
                    <p className="text-xs text-muted-foreground">No schema blocks yet. Use the generator to add templates.</p>
                  ) : null}

                  <ul className="space-y-2">
                    {(schemaDoc.graph ?? []).map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-2 py-2 text-sm">
                        <span className="min-w-0 truncate font-medium">{b.label ?? String(b.data["@type"] ?? "Block")}</span>
                        <span className="flex shrink-0 gap-1">
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="Edit JSON" onClick={() => setBlockEdit(b)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Remove" onClick={() => removeGraphBlock(b.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>

                  {schemaDoc.customJsonLd && typeof schemaDoc.customJsonLd === "object" ? (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-dashed px-2 py-2 text-sm">
                      <span className="text-muted-foreground">Custom JSON-LD (merged last)</span>
                      <Button type="button" variant="ghost" size="sm" className="h-8 text-destructive" onClick={clearCustomJsonLd}>
                        Remove
                      </Button>
                    </div>
                  ) : null}

                  <Button type="button" className="w-full" onClick={() => setSchemaGenOpen(true)}>
                    Schema generator
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2 rounded-md border p-2">
                  <div className="mb-1 flex items-center gap-1 text-sm font-semibold">
                    <Settings2 className="h-3.5 w-3.5" />
                    Robots meta
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={seo.robots?.index !== false}
                      onChange={(e) =>
                        onSeoChange({
                          ...seo,
                          robots: {
                            index: e.target.checked,
                            follow: seo.robots?.follow !== false,
                            noArchive: seo.robots?.noArchive === true,
                          },
                        })
                      }
                    />
                    Index
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={seo.robots?.follow !== false}
                      onChange={(e) =>
                        onSeoChange({
                          ...seo,
                          robots: {
                            index: seo.robots?.index !== false,
                            follow: e.target.checked,
                            noArchive: seo.robots?.noArchive === true,
                          },
                        })
                      }
                    />
                    Follow
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={Boolean(seo.robots?.noArchive)}
                      onChange={(e) =>
                        onSeoChange({
                          ...seo,
                          robots: {
                            index: seo.robots?.index !== false,
                            follow: seo.robots?.follow !== false,
                            noArchive: e.target.checked,
                          },
                        })
                      }
                    />
                    No archive
                  </label>
                </div>

                <div className="space-y-2 rounded-md border p-2">
                  <div className="text-sm font-semibold">Advanced robots</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Max snippet</Label>
                      <Input
                        className="h-8 text-sm"
                        type="number"
                        value={seo.robotsAdvanced?.maxSnippet ?? ""}
                        onChange={(e) =>
                          onSeoChange({
                            ...seo,
                            robotsAdvanced: {
                              ...seo.robotsAdvanced,
                              maxSnippet: e.target.value === "" ? undefined : Number(e.target.value),
                            },
                          })
                        }
                        placeholder="-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Max image preview</Label>
                      <select
                        className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                        value={seo.robotsAdvanced?.maxImagePreview ?? ""}
                        onChange={(e) =>
                          onSeoChange({
                            ...seo,
                            robotsAdvanced: {
                              ...seo.robotsAdvanced,
                              maxImagePreview: (e.target.value || undefined) as "none" | "standard" | "large" | undefined,
                            },
                          })
                        }
                      >
                        <option value="">Default</option>
                        <option value="none">none</option>
                        <option value="standard">standard</option>
                        <option value="large">large</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wb-schema-doc">Schema document (JSON)</Label>
                  <p className="text-xs text-muted-foreground">
                    Optional <code className="rounded bg-muted px-1">graph</code> array of blocks and optional{" "}
                    <code className="rounded bg-muted px-1">customJsonLd</code>. This is what is stored on the post and merged for{" "}
                    <code className="rounded bg-muted px-1">ld+json</code> on the public page.
                  </p>
                  <Textarea
                    id="wb-schema-doc"
                    rows={10}
                    className="font-mono text-xs"
                    value={advancedJsonDraft}
                    onChange={(e) => setAdvancedJsonDraft(e.target.value)}
                    onBlur={flushAdvancedJson}
                    spellCheck={false}
                  />
                  {advancedErr ? <p className="text-sm text-destructive">{advancedErr}</p> : null}
                  <Button type="button" variant="secondary" size="sm" onClick={flushAdvancedJson}>
                    Validate &amp; apply
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <SnippetPreviewModal
        open={snippetOpen}
        onOpenChange={onSnippetOpenChange}
        documentTitle={title}
        slug={slug}
        siteBase={siteBase}
        seo={seo}
        onChange={onSeoChange}
      />

      <SchemaGeneratorModal
        open={schemaGenOpen}
        onOpenChange={setSchemaGenOpen}
        schema={schema}
        templateContext={templateContext}
        onApply={(next) => onSchemaChange(next)}
      />

      <SchemaBlockJsonDialog
        open={Boolean(blockEdit)}
        onOpenChange={(o) => {
          if (!o) setBlockEdit(null);
        }}
        block={blockEdit}
        onSave={saveEditedBlock}
      />
    </div>
  );
}
