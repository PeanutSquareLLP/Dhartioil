"use client";

import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import { AlignCenter, AlignLeft, AlignRight, ChevronDown, ChevronUp, ImageIcon } from "lucide-react";
import { useCallback } from "react";
import { useMediaInsert } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { moveBlockVertical } from "./block-move-utils";
import type { PostImageAlign, PostImageWidth } from "./post-image";

type Props = {
  editor: Editor;
};

const aligns: PostImageAlign[] = ["left", "center", "right"];
const widths: PostImageWidth[] = ["default", "wide", "full"];

export function ImageBubbleMenu({ editor }: Props) {
  const { openForInsert } = useMediaInsert();

  const replaceImage = useCallback(() => {
    openForInsert((url, meta) => {
      if (editor.isDestroyed) return;
      const attrs = editor.getAttributes("image") as Record<string, string | undefined>;
      editor
        .chain()
        .focus()
        .updateAttributes("image", {
          src: url,
          alt: meta?.alt ?? attrs.alt ?? "",
          mediaAssetId: meta?.id ?? attrs.mediaAssetId ?? null,
        })
        .run();
    });
  }, [editor, openForInsert]);

  return (
    <BubbleMenu
      editor={editor}
      options={{
        placement: "top",
        offset: 8,
        flip: true,
      }}
      shouldShow={({ editor: ed, state }) => {
        if (!ed.isEditable) return false;
        const sel = state.selection;
        return sel instanceof NodeSelection && sel.node.type.name === "image";
      }}
      className="flex"
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-0.5 rounded-lg border border-zinc-200 bg-white px-1 py-0.5 shadow-lg",
          "dark:border-zinc-700 dark:bg-zinc-950",
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          title="Move block up"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => moveBlockVertical(editor, "up")}
        >
          <ChevronUp className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          title="Move block down"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => moveBlockVertical(editor, "down")}
        >
          <ChevronDown className="size-4" />
        </Button>

        <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />

        {aligns.map((align) => {
          const Icon = align === "left" ? AlignLeft : align === "center" ? AlignCenter : AlignRight;
          const cur = (editor.getAttributes("image").align as PostImageAlign | undefined) ?? "center";
          const active = cur === align;
          return (
            <Button
              key={align}
              type="button"
              variant={active ? "secondary" : "ghost"}
              size="icon"
              className="size-8 shrink-0"
              title={`Align ${align}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().updateAttributes("image", { align }).run()}
            >
              <Icon className="size-4" />
            </Button>
          );
        })}

        <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />

        {widths.map((w) => {
          const curW = (editor.getAttributes("image").width as PostImageWidth | undefined) ?? "default";
          const active = curW === w;
          const label = w === "default" ? "Def" : w === "wide" ? "Wide" : "Full";
          return (
            <Button
              key={w}
              type="button"
              variant={active ? "secondary" : "ghost"}
              size="sm"
              className="h-8 shrink-0 px-2 text-xs"
              title={`Width: ${w}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().updateAttributes("image", { width: w }).run()}
            >
              {label}
            </Button>
          );
        })}

        <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />

        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2" title="Replace image" onMouseDown={(e) => e.preventDefault()} onClick={replaceImage}>
          <ImageIcon className="size-4" />
          <span className="text-xs">Replace</span>
        </Button>
      </div>
    </BubbleMenu>
  );
}
