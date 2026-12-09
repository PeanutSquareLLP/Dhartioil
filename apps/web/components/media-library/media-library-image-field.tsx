"use client";

import type { Ref } from "react";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMediaInsert } from "./media-insert-context";

/**
 * Resolves an image href for `<img src>` preview in admin.
 * Absolute http(s) URLs are used as-is. Root-relative paths are prefixed with siteBase when set.
 */
export function mediaLibraryPreviewSrc(siteBase: string, href: string): string {
  const h = href.trim();
  if (!h) return "";
  if (/^https?:\/\//i.test(h)) return h;
  if (h.startsWith("/")) {
    const base = siteBase.trim().replace(/\/$/, "");
    return base ? `${base}${h}` : h;
  }
  return h;
}

function mediaFileLabel(href: string): string {
  const clean = href.split("?")[0] ?? href;
  const name = clean.split("/").filter(Boolean).pop() ?? href;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function approximateRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "";
  const r = width / height;
  if (Math.abs(r - 1) < 0.08) return "1:1";
  if (Math.abs(r - 2) < 0.15) return "~2:1";
  if (Math.abs(r - 16 / 9) < 0.08) return "16:9";
  if (Math.abs(r - 4 / 3) < 0.08) return "4:3";
  if (Math.abs(r - 3 / 2) < 0.08) return "3:2";
  const rounded = Math.round(r * 10) / 10;
  return `~${rounded}:1`;
}

type MediaLibraryImageFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
  siteBase?: string;
  onPicked?: (url: string) => void;
  fit?: "cover" | "contain";
  emptyMessage?: string;
  /** `logo` is a compact row for forms. `featured` is the wide preview used in post sidebars. */
  variant?: "featured" | "logo";
  /** When false, only the media library picker is shown (no paste/edit URL). Default true. */
  allowUrlEdit?: boolean;
  /**
   * Recommended pixel size (from the active theme logo). When set, empty state shows a
   * low-opacity dashed frame at that aspect ratio with size guidance.
   */
  recommendSize?: { width: number; height: number };
};

export function MediaLibraryImageField({
  id,
  label,
  value,
  onChange,
  onBlur,
  name,
  inputRef,
  siteBase = "",
  onPicked,
  fit = "cover",
  emptyMessage = "No image selected. Use Media library or paste a URL below.",
  variant = "featured",
  allowUrlEdit = true,
  recommendSize,
}: MediaLibraryImageFieldProps) {
  const { openForInsert } = useMediaInsert();
  const trimmed = value.trim();
  const preview = mediaLibraryPreviewSrc(siteBase, trimmed);
  const sizeHint = recommendSize
    ? approximateRatioLabel(recommendSize.width, recommendSize.height)
    : null;

  const pickFromLibrary = () =>
    openForInsert((url) => {
      onChange(url);
      onPicked?.(url);
    });

  const urlEditor = allowUrlEdit ? (
    <details className="[&_summary]:outline-none">
      <summary className="cursor-pointer list-none text-xs text-muted-foreground marker:content-none hover:text-foreground [&::-webkit-details-marker]:hidden">
        Paste or edit URL
      </summary>
      <Input
        id={id}
        className="mt-2"
        placeholder="https://… or /uploads/…"
        name={name}
        ref={inputRef}
        value={value}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      />
    </details>
  ) : name || inputRef ? (
    <input type="hidden" id={id} name={name} ref={inputRef} value={value} readOnly aria-hidden />
  ) : null;

  if (variant === "logo") {
    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{label}</Label>
        <div className="rounded-lg border bg-muted/20 p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background">
              {trimmed ? (
                // eslint-disable-next-line @next/next/no-img-element -- arbitrary CMS URLs and uploads paths
                <img src={preview || trimmed} alt="" className="h-full w-full object-contain p-1.5" />
              ) : (
                <div className="flex flex-col items-center gap-0.5 px-1 text-center">
                  <ImageIcon className="h-4 w-4 text-muted-foreground/40" aria-hidden />
                  {sizeHint ? (
                    <span className="text-[9px] leading-tight text-muted-foreground/40">{sizeHint}</span>
                  ) : null}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{trimmed ? mediaFileLabel(trimmed) : "No logo selected"}</p>
              <p className="truncate text-xs text-muted-foreground">
                {trimmed
                  ? trimmed
                  : sizeHint
                    ? `Recommended ${sizeHint} ratio. Choose from the media library.`
                    : allowUrlEdit
                      ? "Choose from the media library, or paste a URL."
                      : "Choose from the media library."}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="secondary" size="sm" className="h-8" onClick={pickFromLibrary}>
                {trimmed ? "Replace" : "Media library"}
              </Button>
              {trimmed ? (
                <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => onChange("")}>
                  Remove
                </Button>
              ) : null}
            </div>
          </div>
          {urlEditor ? <div className="mt-3 border-t pt-2">{urlEditor}</div> : null}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {!trimmed ? (
          <Button type="button" variant="secondary" size="sm" className="h-8" onClick={pickFromLibrary}>
            Media library
          </Button>
        ) : null}
      </div>

      {!trimmed ? (
        <div className="rounded-md border border-dashed border-muted-foreground/25 bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
          {emptyMessage}
        </div>
      ) : (
        <div className="relative aspect-video overflow-hidden rounded-md border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary CMS URLs and uploads paths */}
          <img
            src={preview || trimmed}
            alt=""
            className={fit === "contain" ? "h-full w-full object-contain p-3" : "h-full w-full object-cover"}
          />
          <div className="absolute inset-x-0 bottom-0 flex gap-2 bg-gradient-to-t from-black/55 to-transparent p-2 pt-8">
            <Button type="button" variant="secondary" size="sm" className="h-8 flex-1 bg-background/95 shadow-sm" onClick={pickFromLibrary}>
              Replace
            </Button>
            <Button type="button" variant="secondary" size="sm" className="h-8 flex-1 bg-background/95 shadow-sm" onClick={() => onChange("")}>
              Remove
            </Button>
          </div>
        </div>
      )}

      {urlEditor ? <div className="pt-1">{urlEditor}</div> : null}
    </>
  );
}
