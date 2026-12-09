"use client";

import type { Editor } from "@tiptap/core";
import { Color } from "@tiptap/extension-color";
import Heading from "@tiptap/extension-heading";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle } from "@tiptap/extension-text-style";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  Pilcrow,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { MediaInsertProvider, useMediaInsert } from "@/components/media-library";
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
import { normalizeStoredEmailAssetPath } from "@/lib/forms/email-asset-url";
import { cn } from "@/lib/utils";

const EMAIL_COLOR_PRESETS = [
  "#333333",
  "#0072bc",
  "#2563eb",
  "#16a34a",
  "#dc2626",
  "#ca8a04",
] as const;

const EDITOR_CONTENT_CLASS =
  "confirmation-email-editor prose prose-sm max-w-none min-h-[220px] px-4 py-3 text-[15px] leading-relaxed text-[#333] focus:outline-none [&_a]:text-[#0072bc] [&_a]:underline [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#0072bc] [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#0072bc] [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-md [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6";

type ToolbarProps = {
  editor: Editor;
  disabled?: boolean;
};

function ClassicEditorToolbar({ editor, disabled }: ToolbarProps) {
  const { openForInsert } = useMediaInsert();
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");

  const applyLink = useCallback(() => {
    const url = linkUrl.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    }
    setLinkOpen(false);
  }, [editor, linkUrl]);

  const openLinkEditor = useCallback(() => {
    const previous = editor.getAttributes("link").href as string | undefined;
    setLinkUrl(previous?.trim() || "https://");
    setLinkOpen(true);
  }, [editor]);

  const insertImage = useCallback(() => {
    openForInsert((url) => {
      const stored = normalizeStoredEmailAssetPath(url) ?? url;
      editor.chain().focus().setImage({ src: stored, alt: "" }).run();
    });
  }, [editor, openForInsert]);

  const toolBtn = (active: boolean) =>
    cn("h-8 w-8 shrink-0 p-0", active && "bg-muted");

  return (
    <div
      className="flex flex-wrap items-center gap-0.5 border-b bg-muted/30 px-2 py-1.5"
      role="toolbar"
      aria-label="Formatting"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={toolBtn(editor.isActive("bold"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
        title="Bold"
      >
        <Bold className="size-4" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={toolBtn(editor.isActive("italic"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        title="Italic"
      >
        <Italic className="size-4" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={toolBtn(editor.isActive("underline"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        title="Underline"
      >
        <UnderlineIcon className="size-4" aria-hidden />
      </Button>

      <div className="mx-1 h-6 w-px bg-border" aria-hidden />

      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 p-0"
            disabled={disabled}
            title="Text color"
          >
            <span
              className="size-4 rounded-sm border border-border"
              style={{
                backgroundColor:
                  (editor.getAttributes("textStyle").color as string | undefined) ?? "#333333",
              }}
              aria-hidden
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3" align="start">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Text color</p>
          <div className="flex flex-wrap gap-2">
            {EMAIL_COLOR_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                className="size-7 rounded-md border border-border transition hover:scale-105"
                style={{ backgroundColor: color }}
                title={color}
                onClick={() => editor.chain().focus().setColor(color).run()}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Label htmlFor="email-editor-custom-color" className="sr-only">
              Custom color
            </Label>
            <Input
              id="email-editor-custom-color"
              type="color"
              className="h-9 w-12 cursor-pointer p-1"
              value={
                (editor.getAttributes("textStyle").color as string | undefined) ?? "#333333"
              }
              onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => editor.chain().focus().unsetColor().run()}
            >
              Reset
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <div className="mx-1 h-6 w-px bg-border" aria-hidden />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1 px-2 text-xs"
            disabled={disabled}
          >
            {editor.isActive("heading", { level: 2 }) ? (
              <Heading2 className="size-4" aria-hidden />
            ) : editor.isActive("heading", { level: 3 }) ? (
              <Heading3 className="size-4" aria-hidden />
            ) : (
              <Pilcrow className="size-4" aria-hidden />
            )}
            <span className="hidden sm:inline">Heading</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={() => editor.chain().focus().setParagraph().run()}>
            Paragraph
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            Heading 2
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            Heading 3
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Popover open={linkOpen} onOpenChange={setLinkOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={toolBtn(editor.isActive("link"))}
            disabled={disabled}
            onClick={openLinkEditor}
            title="Link"
          >
            <Link2 className="size-4" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 space-y-3" align="start">
          <div className="space-y-2">
            <Label htmlFor="email-editor-link-url">URL</Label>
            <Input
              id="email-editor-link-url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://"
            />
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={applyLink}>
              Apply
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                editor.chain().focus().unsetLink().run();
                setLinkOpen(false);
              }}
            >
              Remove
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={toolBtn(editor.isActive("bulletList"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        title="Bullet list"
      >
        <List className="size-4" aria-hidden />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 p-0"
        disabled={disabled}
        onClick={insertImage}
        title="Insert image"
      >
        <ImageIcon className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

type EditorInnerProps = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  id?: string;
};

function ConfirmationEmailClassicEditorInner({
  value,
  onChange,
  disabled,
  id,
}: EditorInnerProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
      }),
      Heading.configure({ levels: [2, 3] }),
      Underline,
      TextStyle,
      Color,
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: { style: "color:#0072bc;text-decoration:underline;" },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: {
          style: "display:block;max-width:100%;height:auto;margin:12px 0;border-radius:8px;",
        },
      }),
      Placeholder.configure({
        placeholder: "Write your email message…",
        showOnlyWhenEditable: true,
      }),
    ],
    content: value || "<p></p>",
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id: id ?? "template-html-editor",
        class: EDITOR_CONTENT_CLASS,
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current) {
      editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="min-h-[260px] rounded-md border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
        Loading editor…
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border bg-background">
      <ClassicEditorToolbar editor={editor} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}

export type ConfirmationEmailClassicEditorProps = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  /** Hidden input `name` for form submission */
  name?: string;
  id?: string;
};

export function ConfirmationEmailClassicEditor({
  value,
  onChange,
  disabled,
  name = "htmlBody",
  id = "template-html",
}: ConfirmationEmailClassicEditorProps) {
  return (
    <MediaInsertProvider>
      <ConfirmationEmailClassicEditorInner
        value={value}
        onChange={onChange}
        disabled={disabled}
        id={id}
      />
      <input type="hidden" name={name} value={value} readOnly required={!disabled} />
    </MediaInsertProvider>
  );
}
