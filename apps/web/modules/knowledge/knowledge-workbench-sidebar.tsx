"use client";

import type { Editor } from "@tiptap/core";
import type { JsonLdBlock } from "@repo/seo-workbench";
import type { Control, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { Controller } from "react-hook-form";
import { useEffect, useMemo, useState } from "react";
import { PublishStatus } from "@repo/db";
import type { AnalyzeInput, CheckSection, SchemaDocument, SeoDocument } from "@repo/seo-workbench";
import { extractImages, parseSchemaDocument, schemaDocumentSchema } from "@repo/seo-workbench";
import { ChecklistAccordion } from "@/components/editor-shell/checklist-accordion";
import { FocusKeywordSection } from "@/components/editor-shell/focus-keyword-section";
import { SchemaBlockJsonDialog } from "@/components/editor-shell/schema-block-json-dialog";
import { SchemaGeneratorModal } from "@/components/editor-shell/schema-generator-modal";
import { SeoSocialPanel } from "@/components/editor-shell/seo-social-panel";
import { SidebarTabs } from "@/components/editor-shell/sidebar-tabs";
import { SnippetPreviewModal } from "@/components/editor-shell/snippet-preview-modal";
import { MediaLibraryImageField } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BlockTypographyPanel } from "@/modules/post/editor/block-typography-panel";
import { ImageBlockPanel } from "@/modules/post/editor/image-block-panel";
import { Braces, FileText, Gauge, Pencil, Settings2, Share2, SlidersHorizontal, Trash2 } from "lucide-react";
import type { KnowledgeArticleFormValues } from "./knowledge.schema";
import type { AdminTaxonomyOption } from "./knowledge.service";

export type KnowledgeWorkbenchTab = "article" | "block" | "seo";
export type SeoWorkbenchSubTab = "general" | "social" | "schema" | "advanced";

type Props = {
  tab: KnowledgeWorkbenchTab;
  onTabChange: (t: KnowledgeWorkbenchTab) => void;
  apps: AdminTaxonomyOption[];
  sections: AdminTaxonomyOption[];
  editor: Editor | null;
  slugFollowsTitle: boolean;
  onSlugManualEdit: () => void;
  onRegenerateSlugFromTitle: () => void;
  control: Control<KnowledgeArticleFormValues>;
  register: UseFormRegister<KnowledgeArticleFormValues>;
  setValue: UseFormSetValue<KnowledgeArticleFormValues>;
  seo: SeoDocument;
  onSeoChange: (next: SeoDocument) => void;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  siteBase: string;
  siteHost?: string;
  featuredImageUrl: string;
  checkSections: CheckSection[];
  sectionBadges: Record<CheckSection["id"], "good" | "errors" | "mixed">;
  snippetOpen: boolean;
  onSnippetOpenChange: (o: boolean) => void;
  schema: unknown;
  onSchemaChange: (next: unknown) => void;
  onContentAi?: () => void;
  contentAiDisabled?: boolean;
  onInsertFeaturedImage?: (url: string) => void;
  mediaAltByUrl?: Record<string, string>;
};

function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function KnowledgeWorkbenchSidebar({
  tab,
  onTabChange,
  apps,
  sections,
  editor,
  slugFollowsTitle,
  onSlugManualEdit,
  onRegenerateSlugFromTitle,
  control,
  setValue: _setValue,
  seo,
  onSeoChange,
  title,
  slug,
  excerpt,
  contentHtml,
  siteBase,
  siteHost,
  featuredImageUrl,
  checkSections,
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
  const [seoSubTab, setSeoSubTab] = useState<SeoWorkbenchSubTab>("general");
  const [schemaGenOpen, setSchemaGenOpen] = useState(false);
  const [blockEdit, setBlockEdit] = useState<JsonLdBlock | null>(null);
  const [advancedJsonDraft, setAdvancedJsonDraft] = useState("");
  const [advancedErr, setAdvancedErr] = useState<string | null>(null);

  const schemaDoc = useMemo(() => parseSchemaDocument(schema), [schema]);
  const imgs = useMemo(() => extractImages(contentHtml), [contentHtml]);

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

  const templateContext = useMemo(
    () => ({
      title,
      slug,
      excerpt,
      siteBase,
      featuredImageUrl,
    }),
    [title, slug, siteBase, excerpt, featuredImageUrl],
  );

  useEffect(() => {
    setAdvancedJsonDraft(JSON.stringify(schemaDoc, null, 2));
    setAdvancedErr(null);
  }, [schemaDoc]);

  function flushAdvancedJson() {
    try {
      const parsed = JSON.parse(advancedJsonDraft || "{}");
      const checked = schemaDocumentSchema.safeParse(parsed);
      if (!checked.success) {
        setAdvancedErr(checked.error.issues[0]?.message ?? "Invalid schema JSON");
        return;
      }
      setAdvancedErr(null);
      onSchemaChange(checked.data);
    } catch {
      setAdvancedErr("Invalid JSON");
    }
  }

  function removeGraphBlock(id: string) {
    const next: SchemaDocument = {
      ...schemaDoc,
      graph: (schemaDoc.graph ?? []).filter((b) => b.id !== id),
    };
    onSchemaChange(next);
  }

  function clearCustomJsonLd() {
    const next: SchemaDocument = { ...schemaDoc };
    delete next.customJsonLd;
    onSchemaChange(next);
  }

  function saveEditedBlock(data: Record<string, unknown>) {
    if (!blockEdit) return;
    onSchemaChange({
      ...schemaDoc,
      graph: (schemaDoc.graph ?? []).map((b) =>
        b.id === blockEdit.id ? { ...b, data } : b,
      ),
    });
    setBlockEdit(null);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SidebarTabs
        active={tab}
        onChange={(id) => onTabChange(id as KnowledgeWorkbenchTab)}
        tabs={[
          { id: "article", label: "Article", icon: <FileText className="h-4 w-4" /> },
          { id: "block", label: "Block", icon: <Gauge className="h-4 w-4" /> },
          { id: "seo", label: "SEO", icon: <Settings2 className="h-4 w-4" /> },
        ]}
      />

      {tab === "article" ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
          <div className="space-y-2">
            <Label htmlFor="kb-status">Status</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <select
                  id="kb-status"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value as PublishStatus)}
                >
                  <option value={PublishStatus.DRAFT}>Draft</option>
                  <option value={PublishStatus.PUBLISHED}>Published</option>
                  <option value={PublishStatus.ARCHIVED}>Archived</option>
                </select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Controller
              name="featuredImageUrl"
              control={control}
              render={({ field }) => (
                <MediaLibraryImageField
                  id="kb-featured-url"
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
            <Label htmlFor="kb-excerpt">Excerpt</Label>
            <Controller
              name="excerpt"
              control={control}
              render={({ field }) => <Textarea id="kb-excerpt" rows={3} {...field} value={field.value ?? ""} />}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="kb-slug">Slug</Label>
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onRegenerateSlugFromTitle}>
                Sync from title
              </Button>
            </div>
            <Controller
              name="slug"
              control={control}
              render={({ field }) => (
                <Input id="kb-slug" {...field} value={field.value ?? ""} onFocus={() => onSlugManualEdit()} />
              )}
            />
            {slugFollowsTitle ? (
              <p className="text-xs text-muted-foreground">Updates automatically from the title when unchanged.</p>
            ) : (
              <p className="text-xs text-muted-foreground">Edited manually — use “Sync from title” to follow the title again.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Apps</Label>
            <Controller
              name="appIds"
              control={control}
              render={({ field }) => (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
                  {apps.map((a) => (
                    <label key={a.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={(field.value ?? []).includes(a.id)}
                        onChange={() => field.onChange(toggleId(field.value ?? [], a.id))}
                      />
                      {a.name}
                    </label>
                  ))}
                  {apps.length === 0 ? <p className="text-xs text-muted-foreground">No apps yet.</p> : null}
                </div>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="kb-primary-app">Primary app</Label>
            <Controller
              name="primaryAppId"
              control={control}
              render={({ field }) => (
                <select
                  id="kb-primary-app"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(e.target.value || null)}
                >
                  <option value="">Auto (first selected)</option>
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>Sections</Label>
            <Controller
              name="sectionIds"
              control={control}
              render={({ field }) => (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
                  {sections.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={(field.value ?? []).includes(s.id)}
                        onChange={() => field.onChange(toggleId(field.value ?? [], s.id))}
                      />
                      {s.name}
                    </label>
                  ))}
                  {sections.length === 0 ? <p className="text-xs text-muted-foreground">No sections yet.</p> : null}
                </div>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="kb-primary-section">Primary section</Label>
            <Controller
              name="primarySectionId"
              control={control}
              render={({ field }) => (
                <select
                  id="kb-primary-section"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(e.target.value || null)}
                >
                  <option value="">Auto (first selected)</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            />
          </div>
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
                    {siteBase ? `${siteBase.replace(/\/$/, "")}/knowledge/${slug || "…"}` : `/knowledge/${slug || "…"}`}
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
                  <Label htmlFor="kb-entity" className="text-sm">
                    Primary entity (GEO)
                  </Label>
                  <Input
                    id="kb-entity"
                    value={seo.primaryEntity ?? ""}
                    onChange={(e) => onSeoChange({ ...seo, primaryEntity: e.target.value })}
                    placeholder="Brand or product name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kb-canonical">Canonical URL</Label>
                  <Input
                    id="kb-canonical"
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
                  {checkSections.map((section) => (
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
                      <span className="text-muted-foreground">Custom JSON-LD</span>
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
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kb-schema-doc">Schema document (JSON)</Label>
                  <Textarea
                    id="kb-schema-doc"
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
        pathPrefix="/knowledge"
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
