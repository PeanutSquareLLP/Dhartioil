"use client";

import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { PublishStatus } from "@repo/db";
import {
  analyzeRankMathStyle,
  computeSeoScore,
  extractImages,
  parseSeoDocument,
  schemaDocumentSchema,
  scoreContentForAeo,
  scoreGeoHeuristic,
} from "@repo/seo-workbench";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { EditorShell } from "@/components/editor-shell/editor-shell";
import { EditorTopBar } from "@/components/editor-shell/editor-top-bar";
import { MediaInsertProvider } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import {
  autofillSeoAction,
  autosavePostAction,
  createPostAction,
  generateDraftAction,
  generateFeaturedImageAction,
  restorePostRevisionAction,
  scoreAeoAction,
  suggestSlugFromTitleAction,
  updatePostAction,
} from "./post.actions";
import { PostEditor } from "./post-editor";
import { PostWorkbenchSidebar, type WorkbenchSidebarTab } from "./post-workbench-sidebar";
import type { AdminCategoryRow, PopularTagRow } from "./post.service";
import type { PostRevisionListItem } from "./post-revision.service";
import { postFormSchema, type PostFormValues } from "./post.schema";
import type { PostSeo } from "./post.types";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { toast } from "sonner";
import { slugify } from "./slug-utils";
import { getSiteBaseUrl, getSiteHost, siteHostHint } from "@/lib/site-url";

type Props = {
  categories: AdminCategoryRow[];
  popularTags?: PopularTagRow[];
  defaultValues?: Partial<PostFormValues> & {
    id?: string;
    passwordProtected?: boolean;
    scheduledPublishAt?: Date | string | null;
    isSticky?: boolean;
  };
  initialRevisions?: PostRevisionListItem[];
};

export function PostForm({ categories, popularTags, defaultValues, initialRevisions = [] }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [autosavePending, startAutosave] = useTransition();
  const [restorePending, startRestore] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastAutosaveAt, setLastAutosaveAt] = useState<Date | null>(null);
  const [autosaveError, setAutosaveError] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<WorkbenchSidebarTab>("post");
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [mediaAltByUrl, setMediaAltByUrl] = useState<Record<string, string>>({});
  const [slugFollowsTitle, setSlugFollowsTitle] = useState(() => !defaultValues?.id);

  const formDefaults = useMemo<PostFormValues>(() => {
    const slug =
      defaultValues?.slug && defaultValues.slug.length > 0 ?
        defaultValues.slug
      : slugify(defaultValues?.title ?? "") || "post";
    return {
      title: defaultValues?.title ?? "",
      slug,
      excerpt: defaultValues?.excerpt ?? "",
      contentHtml: defaultValues?.contentHtml ?? "<p></p>",
      contentJson: defaultValues?.contentJson,
      status: defaultValues?.status ?? PublishStatus.DRAFT,
      scheduledPublishAt: defaultValues?.scheduledPublishAt ? new Date(defaultValues.scheduledPublishAt) : null,
      isSticky: defaultValues?.isSticky ?? false,
      passwordProtected: defaultValues?.passwordProtected ?? false,
      visibilityPassword: "",
      categoryIds: defaultValues?.categoryIds ?? [],
      tags: defaultValues?.tags ?? [],
      seo: parseSeoDocument(defaultValues?.seo ?? {}),
      featuredImageUrl: defaultValues?.featuredImageUrl ?? "",
      schema: defaultValues?.schema ?? undefined,
      id: defaultValues?.id,
    };
  }, [defaultValues]);

  const form = useForm<PostFormValues>({
    resolver: zodResolver(postFormSchema) as Resolver<PostFormValues>,
    defaultValues: formDefaults,
  });

  const { setValue } = form;

  const title = useWatch({ control: form.control, name: "title" });
  const slug = useWatch({ control: form.control, name: "slug" });
  const excerpt = useWatch({ control: form.control, name: "excerpt" });
  const status = useWatch({ control: form.control, name: "status" });
  const contentHtml = useWatch({ control: form.control, name: "contentHtml" });
  const seoRaw = useWatch({ control: form.control, name: "seo" });
  const seo = useMemo(() => parseSeoDocument(seoRaw) as PostSeo, [seoRaw]);
  const featuredImageUrl = useWatch({ control: form.control, name: "featuredImageUrl" });

  const htmlForScores = contentHtml ?? "<p></p>";

  const postId = useWatch({ control: form.control, name: "id" });
  const autosaveTitle = useWatch({ control: form.control, name: "title" });
  const autosaveExcerpt = useWatch({ control: form.control, name: "excerpt" });
  const autosaveContentHtml = useWatch({ control: form.control, name: "contentHtml" });

  useEffect(() => {
    if (!postId) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      startAutosave(async () => {
        try {
          await autosavePostAction({
            postId,
            title: form.getValues("title") ?? "",
            excerpt: form.getValues("excerpt"),
            contentHtml: form.getValues("contentHtml"),
            contentJson: form.getValues("contentJson"),
          });
          setLastAutosaveAt(new Date());
          setAutosaveError(false);
        } catch {
          setAutosaveError(true);
          toast.error("Autosave failed");
        }
      });
    }, 4000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [postId, autosaveTitle, autosaveExcerpt, autosaveContentHtml, form, startAutosave]);

  const autosaveHint =
    autosavePending ? "Autosaving…"
    : autosaveError ? "Autosave failed"
    : lastAutosaveAt ? `Autosaved ${lastAutosaveAt.toLocaleTimeString()}`
    : null;

  useEffect(() => {
    let cancelled = false;
    const imgs = extractImages(htmlForScores);
    const need = [...new Set(imgs.filter((i) => !i.alt.trim() && i.src.startsWith("/uploads/")).map((i) => i.src))];
    if (need.length === 0) {
      setMediaAltByUrl({});
      return;
    }
    void (async () => {
      const pairs = await Promise.all(
        need.map(async (url) => {
          try {
            const r = await fetch(`/api/admin/media/by-url?url=${encodeURIComponent(url)}`);
            if (!r.ok) return null;
            const j = (await r.json()) as { alt?: string };
            const alt = (j.alt ?? "").trim();
            return alt ? ([url, alt] as const) : null;
          } catch {
            return null;
          }
        }),
      );
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const p of pairs) {
        if (p) next[p[0]] = p[1];
      }
      setMediaAltByUrl(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [htmlForScores]);

  useEffect(() => {
    if (!slugFollowsTitle) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { slug: next } = await suggestSlugFromTitleAction({
          title: title?.trim() || "post",
          excludePostId: postId,
        });
        if (!cancelled) form.setValue("slug", next, { shouldValidate: true });
      } catch {
        if (!cancelled) form.setValue("slug", slugify(title || "post"), { shouldValidate: true });
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title, slugFollowsTitle, postId, form]);

  const runGenerateDraft = useCallback(() => {
    startTransition(async () => {
      await runWithAdminToast({ success: "Draft generated" }, async () => {
        const t = form.getValues("title") || "Untitled";
        const body =
          form.getValues("contentHtml")?.replace(/<[^>]+>/g, " ").slice(0, 400) || "Start writing…";
        const res = await generateDraftAction({ title: t, body, excerpt: form.getValues("excerpt") });
        form.setValue("contentHtml", res.html, { shouldDirty: true });
      });
    });
  }, [form]);

  const regenerateSlugFromTitle = useCallback(async () => {
    setSlugFollowsTitle(true);
    try {
      const { slug: next } = await suggestSlugFromTitleAction({
        title: form.getValues("title")?.trim() || "post",
        excludePostId: form.getValues("id"),
      });
      form.setValue("slug", next, { shouldValidate: true });
    } catch {
      form.setValue("slug", slugify(form.getValues("title") || "post"), { shouldValidate: true });
    }
  }, [form]);

  const analysis = useMemo(
    () =>
      analyzeRankMathStyle({
        title,
        slug,
        excerpt,
        contentHtml: htmlForScores,
        seo,
        siteHost: siteHostHint(),
        featuredImageUrl,
        mediaAltByUrl: Object.keys(mediaAltByUrl).length ? mediaAltByUrl : undefined,
      }),
    [title, slug, excerpt, htmlForScores, seo, featuredImageUrl, mediaAltByUrl],
  );

  const seoScore = useMemo(
    () =>
      computeSeoScore({
        title,
        slug,
        excerpt,
        contentHtml: htmlForScores,
        seo,
        siteHost: siteHostHint(),
        featuredImageUrl,
        mediaAltByUrl: Object.keys(mediaAltByUrl).length ? mediaAltByUrl : undefined,
      }),
    [title, slug, excerpt, htmlForScores, seo, featuredImageUrl, mediaAltByUrl],
  );

  const aeo = useMemo(() => scoreContentForAeo(htmlForScores, seo), [htmlForScores, seo]);
  const geo = useMemo(() => scoreGeoHeuristic(htmlForScores, seo), [htmlForScores, seo]);

  const onSubmit = form.handleSubmit((values) => {
    const sc = schemaDocumentSchema.safeParse(values.schema ?? {});
    const schemaOut = sc.success ? sc.data : values.schema;

    startTransition(async () => {
      const payload = { ...values, schema: schemaOut };
      if (values.id) {
        const r = await runWithAdminToast({ success: "Post saved" }, () =>
          updatePostAction({ ...payload, id: values.id }),
        );
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Post created" }, () => createPostAction(payload));
      if (r?.id) {
        router.push(`/admin/posts/${r.id}`);
        router.refresh();
      }
    });
  });

  const previewHref = slug && status === PublishStatus.PUBLISHED ? `/blog/${slug}` : undefined;

  return (
    <MediaInsertProvider>
      <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
        <EditorShell
          topBar={
            <EditorTopBar
              title={title}
              onTitleChange={(v) => form.setValue("title", v, { shouldDirty: true })}
              onSave={() => formRef.current?.requestSubmit()}
              saving={pending}
              autosaveHint={postId ? autosaveHint : null}
              seoScore={seoScore}
              aeoScore={aeo.score}
              geoScore={geo.score}
              previewHref={previewHref}
            />
          }
          editor={
            <div className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={runGenerateDraft}>
                  Generate draft
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const postIdInner = form.getValues("id");
                      const r = await runWithAdminToast({ success: "SEO fields updated" }, () =>
                        autofillSeoAction({
                          postId: postIdInner,
                          contentHtml: form.getValues("contentHtml") ?? "",
                        }),
                      );
                      if (r) form.setValue("seo", parseSeoDocument(r.seo), { shouldDirty: true });
                    });
                  }}
                >
                  Autofill SEO
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const postIdInner = form.getValues("id");
                      const res = await runWithAdminToast({ success: "AEO scores refreshed" }, () =>
                        scoreAeoAction({
                          postId: postIdInner,
                          contentHtml: form.getValues("contentHtml") ?? "",
                        }),
                      );
                      if (!res) return;
                      form.setValue(
                        "contentJson",
                        {
                          ...(typeof form.getValues("contentJson") === "object"
                            ? (form.getValues("contentJson") as object)
                            : {}),
                          aeoPreview: res.score,
                        },
                        { shouldDirty: true },
                      );
                      if (postIdInner) router.refresh();
                    });
                  }}
                >
                  Run AEO score
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await runWithAdminToast({ success: "Featured image added" }, async () => {
                        const out = await generateFeaturedImageAction({
                          title: form.getValues("title") || "Post",
                          excerpt: form.getValues("excerpt"),
                        });
                        if (!out.url) throw new Error("No image URL returned");
                        return out;
                      });
                      if (!res?.url) return;
                      form.setValue("featuredImageUrl", res.url, { shouldDirty: true });
                      const cur = parseSeoDocument(form.getValues("seo"));
                      if (!cur.ogImage) {
                        form.setValue("seo", { ...cur, ogImage: res.url }, { shouldDirty: true });
                      }
                    });
                  }}
                >
                  Featured image (AI)
                </Button>
              </div>
              <PostEditor
                value={contentHtml ?? ""}
                onChange={(html) => form.setValue("contentHtml", html, { shouldDirty: true })}
                onEditorReady={setEditor}
                onContentAi={runGenerateDraft}
              />
            </div>
          }
          sidebar={
            <Controller
              name="schema"
              control={form.control}
              render={({ field }) => (
                <PostWorkbenchSidebar
                  tab={sidebarTab}
                  onTabChange={setSidebarTab}
                  categories={categories}
                  popularTags={popularTags}
                  editor={editor}
                  slugFollowsTitle={slugFollowsTitle}
                  onSlugManualEdit={() => setSlugFollowsTitle(false)}
                  onRegenerateSlugFromTitle={() => void regenerateSlugFromTitle()}
                  control={form.control}
                  register={form.register}
                  setValue={setValue}
                  postId={postId}
                  initialRevisions={initialRevisions}
                  restoreRevisionPending={restorePending}
                  onRestoreRevision={(revisionId) => {
                    startRestore(async () => {
                      const id = form.getValues("id");
                      if (!id) return;
                      const r = await runWithAdminToast({ success: "Revision restored" }, () =>
                        restorePostRevisionAction({ postId: id, revisionId }),
                      );
                      if (r !== undefined) router.refresh();
                    });
                  }}
                  seo={seo}
                  onSeoChange={(next) => form.setValue("seo", next, { shouldDirty: true, shouldValidate: true })}
                  title={title}
                  slug={slug}
                  excerpt={excerpt ?? ""}
                  contentHtml={htmlForScores}
                  siteBase={getSiteBaseUrl()}
                  siteHost={getSiteHost()}
                  featuredImageUrl={featuredImageUrl ?? ""}
                  sections={analysis.sections}
                  sectionBadges={analysis.sectionBadges}
                  snippetOpen={snippetOpen}
                  onSnippetOpenChange={setSnippetOpen}
                  schema={field.value}
                  onSchemaChange={(next) => field.onChange(next)}
                  contentAiDisabled={pending}
                  onContentAi={() => {
                    startTransition(async () => {
                      const postIdInner = form.getValues("id");
                      const res = await runWithAdminToast({ success: "SEO fields updated" }, () =>
                        autofillSeoAction({
                          postId: postIdInner,
                          contentHtml: form.getValues("contentHtml") ?? "",
                        }),
                      );
                      if (res) form.setValue("seo", parseSeoDocument(res.seo), { shouldDirty: true });
                    });
                  }}
                  onInsertFeaturedImage={(url) => {
                    form.setValue("featuredImageUrl", url, { shouldDirty: true });
                  }}
                  mediaAltByUrl={mediaAltByUrl}
                />
              )}
            />
          }
        />
      </form>
    </MediaInsertProvider>
  );
}
