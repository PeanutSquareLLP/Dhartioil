"use client";

import type { AnalyzeInput, SeoDocument } from "@repo/seo-workbench";
import { scoreFocusKeywordBadge, scoreSecondaryKeywordBadge } from "@repo/seo-workbench";
import { BarChart3, CircleHelp, Sparkles, Star, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function tierPillClass(tier: "good" | "mixed" | "poor") {
  if (tier === "good") return "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100";
  if (tier === "mixed") return "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100";
  return "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-100";
}

type Props = {
  seo: SeoDocument;
  onSeoChange: (next: SeoDocument) => void;
  analyzeInput: AnalyzeInput;
  onContentAi?: () => void;
  contentAiDisabled?: boolean;
};

export function FocusKeywordSection({ seo, onSeoChange, analyzeInput, onContentAi, contentAiDisabled }: Props) {
  const [secondaryDraft, setSecondaryDraft] = useState("");
  const [focusDraft, setFocusDraft] = useState(seo.focusKeyword ?? "");

  const primaryScore = useMemo(() => scoreFocusKeywordBadge(analyzeInput), [analyzeInput]);

  useEffect(() => {
    setFocusDraft((d) => {
      const ext = seo.focusKeyword ?? "";
      if (document.activeElement?.id === "wb-focus-primary-input") return d;
      return ext;
    });
  }, [seo.focusKeyword]);

  const additional = seo.additionalKeywords ?? [];

  return (
    <TooltipProvider delayDuration={300}>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Label className="text-sm font-medium">Focus keyword</Label>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="Help">
                  <CircleHelp className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                Primary phrase you want this post to rank for. Additional keywords are supporting phrases.
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex shrink-0 gap-1">
            {onContentAi ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 border-violet-300 bg-violet-50 text-xs text-violet-900 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100"
                disabled={contentAiDisabled}
                onClick={onContentAi}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Content AI
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="SEO scores in toolbar" disabled>
              <BarChart3 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-[4.5rem] rounded-md border border-input bg-muted/20 p-2">
          <div className="flex flex-wrap items-start gap-2">
            {(seo.focusKeyword ?? "").trim() ? (
              <span
                className={cn(
                  "relative inline-flex max-w-full items-center gap-1 rounded-full border px-3 py-1.5 pr-8 text-sm font-medium shadow-sm",
                  tierPillClass(primaryScore.tier),
                )}
              >
                <Star className="h-3.5 w-3.5 shrink-0 fill-current opacity-80" aria-hidden />
                <span className="truncate">{seo.focusKeyword}</span>
                <span className="sr-only">
                  Score {primaryScore.score} of 100, {primaryScore.passed}/{primaryScore.total} checks passed
                </span>
                <button
                  type="button"
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  aria-label="Remove focus keyword"
                  onClick={() => {
                    onSeoChange({ ...seo, focusKeyword: "" });
                    setFocusDraft("");
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : null}

            {additional.map((kw) => {
              const { tier } = scoreSecondaryKeywordBadge(kw, analyzeInput);
              return (
                <span
                  key={kw}
                  className={cn(
                    "relative inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 pr-7 text-xs font-medium",
                    tierPillClass(tier),
                  )}
                >
                  <span className="truncate">{kw}</span>
                  <button
                    type="button"
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    aria-label={`Remove ${kw}`}
                    onClick={() =>
                      onSeoChange({
                        ...seo,
                        additionalKeywords: additional.filter((k) => k !== kw),
                      })
                    }
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>

          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="wb-focus-primary-input"
              className="h-9 text-sm"
              value={focusDraft}
              onChange={(e) => setFocusDraft(e.target.value)}
              onBlur={() => {
                const t = focusDraft.trim();
                if (t !== (seo.focusKeyword ?? "").trim()) {
                  onSeoChange({ ...seo, focusKeyword: t });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const t = focusDraft.trim();
                  onSeoChange({ ...seo, focusKeyword: t });
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder="Primary focus keyword…"
            />
            <Input
              className="h-9 text-sm"
              value={secondaryDraft}
              onChange={(e) => setSecondaryDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const t = secondaryDraft.trim();
                if (!t || additional.includes(t)) {
                  setSecondaryDraft("");
                  return;
                }
                onSeoChange({ ...seo, additionalKeywords: [...additional, t] });
                setSecondaryDraft("");
              }}
              placeholder="Add keyword (Enter)"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-input"
            checked={Boolean(seo.pillarContent)}
            onChange={(e) => onSeoChange({ ...seo, pillarContent: e.target.checked })}
          />
          <span className="flex items-center gap-1">
            This post is Pillar Content
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex text-muted-foreground">
                  <CircleHelp className="h-4 w-4" />
                </span>
              </TooltipTrigger>
              <TooltipContent>Mark cornerstone content you want to prioritize internally.</TooltipContent>
            </Tooltip>
          </span>
        </label>
      </div>
    </TooltipProvider>
  );
}
