"use client";

import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import type { TextPreset } from "./paragraph-preset";
import { presetLabel } from "./paragraph-preset";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const presets: { id: TextPreset; label: string }[] = [
  { id: "small", label: "S" },
  { id: "medium", label: "M" },
  { id: "large", label: "L" },
  { id: "xl", label: "XL" },
];

type Props = {
  editor: Editor | null;
};

export function BlockTypographyPanel({ editor }: Props) {
  const [preset, setPreset] = useState<TextPreset | null>(null);
  const [isParagraph, setIsParagraph] = useState(false);

  useEffect(() => {
    if (!editor) {
      setPreset(null);
      setIsParagraph(false);
      return;
    }

    const sync = () => {
      const active =
        editor.isActive("paragraph") &&
        !editor.isActive("heading") &&
        !editor.isActive("bulletList") &&
        !editor.isActive("orderedList") &&
        !editor.isActive("blockquote");
      setIsParagraph(active);
      if (active) {
        const attrs = editor.getAttributes("paragraph");
        setPreset(presetLabel(attrs.textPreset as string | undefined));
      } else {
        setPreset(null);
      }
    };

    sync();
    editor.on("selectionUpdate", sync);
    editor.on("transaction", sync);
    return () => {
      editor.off("selectionUpdate", sync);
      editor.off("transaction", sync);
    };
  }, [editor]);

  if (!editor || !isParagraph) {
    return (
      <div className="rounded-md border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
        Select a paragraph block in the editor to change typography.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Typography</Label>
        <p className="mt-1 text-sm text-muted-foreground">Size presets for the selected paragraph.</p>
      </div>
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => {
          const selected = preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              className={cn(
                "min-w-[2.25rem] rounded-md border px-2 py-1.5 text-sm font-medium transition-colors",
                selected ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted",
              )}
              onClick={() => {
                const next = selected ? null : p.id;
                editor.chain().focus().updateAttributes("paragraph", { textPreset: next }).run();
                setPreset(next);
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
