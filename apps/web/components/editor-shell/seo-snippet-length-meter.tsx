"use client";

import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Approximate Google desktop SERP measure (Arial-style). */
function measureTextWidthPx(text: string, font: string): number {
  if (typeof document === "undefined") return 0;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  ctx.font = font;
  return ctx.measureText(text || "").width;
}

const TITLE_FONT = '500 18px Arial, "Helvetica Neue", Helvetica, sans-serif';
const DESC_FONT = '400 14px Arial, "Helvetica Neue", Helvetica, sans-serif';

type MeterKind = "title" | "description";

function meterConfig(kind: MeterKind) {
  if (kind === "title") {
    return {
      charTarget: 60,
      pxTarget: 580,
      font: TITLE_FONT,
    };
  }
  return {
    charTarget: 160,
    pxTarget: 920,
    font: DESC_FONT,
  };
}

/** Map ratio (current px / target px) to a traffic-light tier for the marker. */
function tierForRatio(ratio: number): "short" | "good" | "long" | "over" {
  if (ratio < 0.55) return "short";
  if (ratio <= 1) return "good";
  if (ratio <= 1.12) return "long";
  return "over";
}

const markerRing: Record<ReturnType<typeof tierForRatio>, string> = {
  short: "bg-red-500 ring-red-500/30",
  good: "bg-emerald-500 ring-emerald-500/35",
  long: "bg-amber-500 ring-amber-500/35",
  over: "bg-red-600 ring-red-600/35",
};

type Props = {
  kind: MeterKind;
  value: string;
  className?: string;
};

export function SeoSnippetLengthMeter({ kind, value, className }: Props) {
  const { charTarget, pxTarget, font } = meterConfig(kind);
  const text = value ?? "";
  const charCount = [...text].length;
  const px = useMemo(() => Math.round(measureTextWidthPx(text, font)), [text, font]);
  const ratio = pxTarget > 0 ? px / pxTarget : 0;
  const markerPct = Math.min(100, Math.max(0, ratio * 100));
  const tier = tierForRatio(ratio);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-end gap-x-2 text-xs tabular-nums text-muted-foreground">
        <span>
          {charCount} / {charTarget}
        </span>
        <span className="text-muted-foreground/70">
          ({px}px / {pxTarget}px)
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/60">
        {/* Rank Math–style multi-zone track */}
        <div
          className="absolute inset-0 opacity-90"
          style={{
            background:
              "linear-gradient(90deg, rgb(239 68 68) 0%, rgb(249 115 22) 14%, rgb(234 179 8) 28%, rgb(34 197 94) 42%, rgb(34 197 94) 58%, rgb(234 179 8) 72%, rgb(249 115 22) 86%, rgb(239 68 68) 100%)",
          }}
        />
        <div
          className={cn(
            "absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full ring-2 ring-background",
            markerRing[tier],
          )}
          style={{ left: `calc(${markerPct}% - 1px)` }}
          aria-hidden
        />
      </div>
    </div>
  );
}

export function SeoSnippetFieldHeader({
  htmlFor,
  label,
  kind,
  value,
}: {
  htmlFor: string;
  label: string;
  kind: MeterKind;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <Label htmlFor={htmlFor} className="shrink-0 pt-0.5">
        {label}
      </Label>
      <div className="w-full sm:max-w-[min(100%,16rem)] sm:shrink-0">
        <SeoSnippetLengthMeter kind={kind} value={value} />
      </div>
    </div>
  );
}
