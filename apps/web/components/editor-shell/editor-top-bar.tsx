"use client";

import { ExternalLink, LayoutList, Redo2, Undo2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScoreBadge } from "./score-badge";

type Props = {
  title: string;
  onTitleChange: (value: string) => void;
  onSave: () => void;
  saving?: boolean;
  /** WordPress-style autosave line (e.g. “Autosaved 3:42 PM”). */
  autosaveHint?: string | null;
  seoScore: number;
  aeoScore: number;
  geoScore?: number;
  previewHref?: string;
};

export function EditorTopBar({
  title,
  onTitleChange,
  onSave,
  saving,
  autosaveHint,
  seoScore,
  aeoScore,
  geoScore,
  previewHref,
}: Props) {
  return (
    <div className="flex h-12 items-center gap-2 border-b border-border bg-muted/40 px-2">
      <div className="flex shrink-0 items-center gap-1 text-muted-foreground">
        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled title="Undo">
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled title="Redo">
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled title="Outline">
          <LayoutList className="h-4 w-4" />
        </Button>
      </div>
      <div className="min-w-0 flex-1 px-2">
        <Input
          value={title ?? ""}
          onChange={(e) => onTitleChange(e.target.value)}
          className={
            title?.trim()
              ? "h-10 border-0 bg-transparent text-base font-semibold shadow-none focus-visible:ring-0 md:text-lg"
              : "h-10 border-0 bg-transparent text-xl font-semibold tracking-tight text-muted-foreground shadow-none placeholder:text-muted-foreground/80 focus-visible:ring-0 md:text-2xl"
          }
          placeholder="Add title"
        />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {previewHref ? (
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" asChild>
            <a href={previewHref} target="_blank" rel="noreferrer" title="View">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        ) : null}
        <ScoreBadge label="SEO" value={seoScore} variant="seo" />
        <ScoreBadge label="AEO" value={aeoScore} variant="aeo" />
        {geoScore !== undefined ? <ScoreBadge label="GEO" value={geoScore} variant="geo" /> : null}
        {autosaveHint ? <span className="hidden text-xs text-muted-foreground sm:inline max-w-[10rem] truncate">{autosaveHint}</span> : null}
        <Button type="button" size="sm" onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
