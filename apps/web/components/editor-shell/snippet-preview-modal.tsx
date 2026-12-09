"use client";

import { useState } from "react";
import type { SeoDocument } from "@repo/seo-workbench";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SeoSnippetFieldHeader } from "@/components/editor-shell/seo-snippet-length-meter";
import { SeoSocialPanel } from "@/components/editor-shell/seo-social-panel";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Post title (H1), not necessarily SEO title */
  documentTitle: string;
  slug: string;
  siteBase: string;
  /** Public path prefix, e.g. `/blog` or `/knowledge`. Defaults to `/blog`. */
  pathPrefix?: string;
  seo: SeoDocument;
  onChange: (next: SeoDocument) => void;
};

export function SnippetPreviewModal({
  open,
  onOpenChange,
  documentTitle,
  slug,
  siteBase,
  pathPrefix = "/blog",
  seo,
  onChange,
}: Props) {
  const [tab, setTab] = useState<"general" | "social">("general");

  const path = `${pathPrefix.replace(/\/$/, "")}/${slug}`;
  const displayUrl = `${siteBase.replace(/\/$/, "")}${path}`;
  const metaTitle = seo.title?.trim() || documentTitle;
  const metaDesc = seo.description?.trim() || "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preview snippet editor</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2 border-b pb-2">
          <Button type="button" size="sm" variant={tab === "general" ? "default" : "outline"} onClick={() => setTab("general")}>
            General
          </Button>
          <Button type="button" size="sm" variant={tab === "social" ? "default" : "outline"} onClick={() => setTab("social")}>
            Social
          </Button>
        </div>

        {tab === "general" ? (
          <div className="space-y-4">
            <div className="rounded border bg-white p-3 text-sm shadow-sm">
              <div className="truncate text-xs text-muted-foreground">{displayUrl}</div>
              <div className="line-clamp-2 text-lg text-[#1a0dab]">{metaTitle}</div>
              <div className="line-clamp-2 text-xs leading-relaxed text-[#4d5156]">{metaDesc || "Meta description…"}</div>
            </div>
            <div className="space-y-2">
              <SeoSnippetFieldHeader htmlFor="snippet-seo-title" label="SEO title" kind="title" value={seo.title ?? ""} />
              <Input
                id="snippet-seo-title"
                value={seo.title ?? ""}
                onChange={(e) => onChange({ ...seo, title: e.target.value })}
                placeholder={documentTitle}
              />
              <p className="text-xs text-muted-foreground">This is the title shown in search results (leave blank to use the post title).</p>
            </div>
            <div className="space-y-2">
              <SeoSnippetFieldHeader htmlFor="snippet-seo-desc" label="Meta description" kind="description" value={seo.description ?? ""} />
              <Textarea
                id="snippet-seo-desc"
                rows={4}
                value={seo.description ?? ""}
                onChange={(e) => onChange({ ...seo, description: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                This is what will appear as the description when this post shows up in the search results.
              </p>
            </div>
          </div>
        ) : (
          <SeoSocialPanel
            variant="modal"
            seo={seo}
            onChange={onChange}
            siteBase={siteBase}
            documentTitle={documentTitle}
            slug={slug}
            pathPrefix={pathPrefix}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
