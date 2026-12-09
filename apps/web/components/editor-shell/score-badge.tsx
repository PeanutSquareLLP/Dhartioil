"use client";

import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: number;
  max?: number;
  variant?: "seo" | "aeo" | "geo";
};

export function ScoreBadge({ label, value, max = 100, variant = "seo" }: Props) {
  const tone =
    variant === "seo"
      ? "border-emerald-600/40 bg-emerald-50 text-emerald-900"
      : variant === "aeo"
        ? "border-fuchsia-600/40 bg-fuchsia-50 text-fuchsia-900"
        : "border-sky-600/40 bg-sky-50 text-sky-900";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums",
        tone,
      )}
    >
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      {value}/{max}
    </span>
  );
}
