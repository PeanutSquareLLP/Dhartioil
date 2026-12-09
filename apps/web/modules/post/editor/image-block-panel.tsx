"use client";

import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useState } from "react";
import { useMediaInsert } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { PostImageAlign, PostImageAspect, PostImageShape, PostImageWidth } from "./post-image";

type Props = {
  editor: Editor | null;
};

const aligns: { id: PostImageAlign; label: string }[] = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
];

const widths: { id: PostImageWidth; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "wide", label: "Wide" },
  { id: "full", label: "Full" },
];

const shapes: { id: PostImageShape; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "rounded", label: "Rounded" },
];

const aspects: { id: PostImageAspect; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "square", label: "1:1" },
  { id: "four-three", label: "4:3" },
  { id: "sixteen-nine", label: "16:9" },
];

export function ImageBlockPanel({ editor }: Props) {
  const { openForInsert } = useMediaInsert();
  const [onImage, setOnImage] = useState(false);
  const [attrs, setAttrs] = useState<Record<string, unknown>>({});

  const read = useCallback(() => {
    if (!editor) {
      setOnImage(false);
      setAttrs({});
      return;
    }
    const active = editor.isActive("image");
    setOnImage(active);
    if (active) setAttrs(editor.getAttributes("image"));
  }, [editor]);

  useEffect(() => {
    read();
    if (!editor) return;
    editor.on("selectionUpdate", read);
    editor.on("transaction", read);
    return () => {
      editor.off("selectionUpdate", read);
      editor.off("transaction", read);
    };
  }, [editor, read]);

  const patch = useCallback(
    (next: Record<string, unknown>) => {
      if (!editor) return;
      editor.chain().focus().updateAttributes("image", next).run();
      setAttrs((a) => ({ ...a, ...next }));
    },
    [editor],
  );

  const replaceImage = useCallback(() => {
    if (!editor) return;
    openForInsert((url, meta) => {
      if (editor.isDestroyed) return;
      const cur = editor.getAttributes("image") as Record<string, string | undefined>;
      editor
        .chain()
        .focus()
        .updateAttributes("image", {
          src: url,
          alt: meta?.alt ?? cur.alt ?? "",
          mediaAssetId: meta?.id ?? cur.mediaAssetId ?? null,
        })
        .run();
      read();
    });
  }, [editor, openForInsert, read]);

  if (!editor || !onImage) {
    return (
      <div className="rounded-md border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
        Select an image in the editor to change alignment, width, aspect ratio, corners, or alt text.
      </div>
    );
  }

  const align = ((attrs.align as PostImageAlign) ?? "center") as PostImageAlign;
  const width = ((attrs.width as PostImageWidth) ?? "default") as PostImageWidth;
  const shape = ((attrs.shape as PostImageShape) ?? "default") as PostImageShape;
  const aspect = ((attrs.aspect as PostImageAspect) ?? "original") as PostImageAspect;
  const alt = String(attrs.alt ?? "");

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Image</Label>
        <p className="mt-1 text-sm text-muted-foreground">Layout and accessibility for the selected image.</p>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Style</Label>
        <div className="flex flex-wrap gap-1">
          {shapes.map((s) => (
            <button
              key={s.id}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                shape === s.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted",
              )}
              onClick={() => patch({ shape: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Alignment</Label>
        <div className="flex flex-wrap gap-1">
          {aligns.map((a) => (
            <button
              key={a.id}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                align === a.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted",
              )}
              onClick={() => patch({ align: a.id })}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Width</Label>
        <div className="flex flex-wrap gap-1">
          {widths.map((w) => (
            <button
              key={w.id}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                width === w.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted",
              )}
              onClick={() => patch({ width: w.id })}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="img-panel-aspect" className="text-xs text-muted-foreground">
          Aspect ratio
        </Label>
        <select
          id="img-panel-aspect"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
          value={aspect}
          onChange={(e) => patch({ aspect: e.target.value as PostImageAspect })}
        >
          {aspects.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="img-panel-alt">Alt text</Label>
        <Textarea
          id="img-panel-alt"
          rows={3}
          value={alt}
          placeholder="Describe the image for screen readers and SEO"
          onChange={(e) => patch({ alt: e.target.value })}
        />
      </div>

      <Button type="button" variant="secondary" size="sm" className="w-full" onClick={replaceImage}>
        Replace image…
      </Button>
    </div>
  );
}
