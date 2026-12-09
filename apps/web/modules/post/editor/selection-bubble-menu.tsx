"use client";

import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import { AllSelection, TextSelection } from "@tiptap/pm/state";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Italic,
  Link2,
  MoreVertical,
  Sparkles,
  Type,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getBlockAround, moveBlockVertical } from "./block-move-utils";

type Props = {
  editor: Editor;
};

async function copySelectionText(editor: Editor) {
  const { from, to } = editor.state.selection;
  const text = editor.state.doc.textBetween(from, to, "\n");
  await navigator.clipboard.writeText(text);
}

export function SelectionBubbleMenu({ editor }: Props) {
  const alignments = ["left", "center", "right", "justify"] as const;
  /** Synchronous pin so BubbleMenu stays mounted when PM collapses selection before Radix onOpenChange(true). */
  const latchCountRef = useRef(0);
  const [, setLatchEpoch] = useState(0);
  const blockMenuOpenRef = useRef(false);
  const moreMenuOpenRef = useRef(false);
  const linkMenuOpenRef = useRef(false);
  const [morePopoverOpen, setMorePopoverOpen] = useState(false);

  const pinLatch = useCallback(() => {
    latchCountRef.current += 1;
    flushSync(() => setLatchEpoch((n) => n + 1));
  }, []);

  const unpinLatch = useCallback(() => {
    latchCountRef.current = Math.max(0, latchCountRef.current - 1);
    flushSync(() => setLatchEpoch((n) => n + 1));
  }, []);

  const [linkUrl, setLinkUrl] = useState("https://");
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);

  useEffect(() => {
    linkMenuOpenRef.current = linkPopoverOpen;
  }, [linkPopoverOpen]);

  const handleMoreOpenChange = useCallback(
    (open: boolean) => {
      setMorePopoverOpen(open);
      moreMenuOpenRef.current = open;
      if (!open) unpinLatch();
    },
    [unpinLatch],
  );

  const onLinkOpenChange = useCallback(
    (open: boolean) => {
      setLinkPopoverOpen(open);
      if (open) {
        const href = (editor.getAttributes("link").href as string | undefined)?.trim();
        setLinkUrl(href && href.length > 0 ? href : "https://");
      } else {
        unpinLatch();
      }
    },
    [editor, unpinLatch],
  );

  const applyLink = useCallback(() => {
    const trimmed = linkUrl.trim();
    if (trimmed === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    }
    onLinkOpenChange(false);
  }, [editor, linkUrl, onLinkOpenChange]);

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
        if (ed.isActive("codeBlock")) return false;
        if (latchCountRef.current > 0) return true;
        const sel = state.selection;
        if (sel instanceof AllSelection) return true;
        return sel instanceof TextSelection && !sel.empty;
      }}
      className="flex"
    >
      <div
        className={cn(
          "flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-white px-1 py-0.5 shadow-lg",
          "dark:border-zinc-700 dark:bg-zinc-950",
        )}
      >
        <DropdownMenu
          modal={false}
          onOpenChange={(open) => {
            blockMenuOpenRef.current = open;
            if (!open) unpinLatch();
          }}
        >
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-0.5 px-2"
              aria-label="Block type"
              onPointerDownCapture={() => {
                if (!blockMenuOpenRef.current) pinLatch();
              }}
            >
              <Type className="size-4 shrink-0" />
              <ChevronDown className="size-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[10rem]" onCloseAutoFocus={(e) => e.preventDefault()}>
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                editor.chain().focus().setParagraph().run();
              }}
            >
              Paragraph
            </DropdownMenuItem>
            {[1, 2, 3].map((level) => (
              <DropdownMenuItem
                key={level}
                onSelect={(e) => {
                  e.preventDefault();
                  editor.chain().focus().setHeading({ level: level as 1 | 2 | 3 }).run();
                }}
              >
                Heading {level}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <ToolbarSep />

        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" disabled title="Drag block (coming soon)">
          <GripVertical className="size-4" />
        </Button>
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

        <ToolbarSep />

        {alignments.map((align) => {
          const Icon = align === "left" ? AlignLeft : align === "center" ? AlignCenter : align === "right" ? AlignRight : AlignJustify;
          const active = editor.isActive({ textAlign: align });
          return (
            <Button
              key={align}
              type="button"
              variant={active ? "secondary" : "ghost"}
              size="icon"
              className="size-8 shrink-0"
              title={`Align ${align}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().setTextAlign(align).run()}
            >
              <Icon className="size-4" />
            </Button>
          );
        })}

        <ToolbarSep />

        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 opacity-40" disabled title="AI (coming soon)">
          <Sparkles className="size-4" />
        </Button>

        <ToolbarSep />

        <Button
          type="button"
          variant={editor.isActive("bold") ? "secondary" : "ghost"}
          size="icon"
          className="size-8 shrink-0"
          title="Bold"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-4" />
        </Button>
        <Button
          type="button"
          variant={editor.isActive("italic") ? "secondary" : "ghost"}
          size="icon"
          className="size-8 shrink-0"
          title="Italic"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-4" />
        </Button>

        <Popover modal={false} open={linkPopoverOpen} onOpenChange={onLinkOpenChange}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={editor.isActive("link") ? "secondary" : "ghost"}
              size="icon"
              className="size-8 shrink-0"
              title="Link"
              aria-expanded={linkPopoverOpen}
              onPointerDownCapture={() => {
                if (!linkMenuOpenRef.current) pinLatch();
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <Link2 className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="center" side="top" className="w-80" onCloseAutoFocus={(e) => e.preventDefault()}>
            <div className="space-y-2">
              <Label htmlFor="bubble-link-url">Link URL</Label>
              <Input
                id="bubble-link-url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyLink();
                  }
                }}
              />
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => onLinkOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={applyLink}>
                  Apply
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <ToolbarSep />

        {/* Radix DropdownMenu measured a 0×0 anchor inside TipTap BubbleMenu (see debug H-layout); Popover anchors like Link. */}
        <Popover modal={false} open={morePopoverOpen} onOpenChange={handleMoreOpenChange}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              title="More"
              aria-label="More"
              aria-expanded={morePopoverOpen}
              onPointerDownCapture={() => {
                if (!moreMenuOpenRef.current) pinLatch();
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <MoreVertical className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="top"
            className="w-auto min-w-[13rem] p-1"
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <button
              type="button"
              className="flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                void copySelectionText(editor).then(() => editor.chain().focus().run());
                handleMoreOpenChange(false);
              }}
            >
              <span className="flex-1 text-left">Copy</span>
              <span className="ml-auto text-xs tracking-widest opacity-60">Ctrl+C</span>
            </button>
            <button
              type="button"
              className="flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                void copySelectionText(editor).then(() => {
                  editor.chain().focus().deleteSelection().run();
                });
                handleMoreOpenChange(false);
              }}
            >
              <span className="flex-1 text-left">Cut</span>
              <span className="ml-auto text-xs tracking-widest opacity-60">Ctrl+X</span>
            </button>
            <button
              type="button"
              className="flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const block = getBlockAround(editor, editor.state.selection.from);
                if (block) editor.chain().focus().insertContentAt(block.end, block.node.toJSON()).run();
                handleMoreOpenChange(false);
              }}
            >
              <span className="flex-1 text-left">Duplicate block</span>
              <span className="ml-auto text-xs tracking-widest opacity-60">Ctrl+Shift+D</span>
            </button>
            <div className="-mx-1 my-1 h-px bg-muted" role="separator" />
            <button
              type="button"
              className="flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const block = getBlockAround(editor, editor.state.selection.from);
                if (block) editor.chain().focus().insertContentAt(block.start, { type: "paragraph" }).run();
                handleMoreOpenChange(false);
              }}
            >
              <span className="flex-1 text-left">Add before</span>
              <span className="ml-auto text-xs tracking-widest opacity-60">Ctrl+Alt+T</span>
            </button>
            <button
              type="button"
              className="flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const block = getBlockAround(editor, editor.state.selection.from);
                if (block) editor.chain().focus().insertContentAt(block.end, { type: "paragraph" }).run();
                handleMoreOpenChange(false);
              }}
            >
              <span className="flex-1 text-left">Add after</span>
              <span className="ml-auto text-xs tracking-widest opacity-60">Ctrl+Alt+Y</span>
            </button>
          </PopoverContent>
        </Popover>
      </div>
    </BubbleMenu>
  );
}

function ToolbarSep() {
  return <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />;
}
