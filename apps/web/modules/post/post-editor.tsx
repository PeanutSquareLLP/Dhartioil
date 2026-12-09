"use client";

/// <reference path="../../types/tiptap-custom-commands.d.ts" />
import type { Editor } from "@tiptap/core";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import { FloatingMenu } from "@tiptap/react/menus";
import { EditorContent, EditorContext, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { FaqBlock } from "./editor/faq-block";
import { HeadingWithId } from "./editor/heading-with-id";
import { ParagraphWithPreset } from "./editor/paragraph-preset";
import { ImageBubbleMenu } from "./editor/image-bubble-menu";
import { POST_IMAGE_LAYOUT_CLASSES, PostImage } from "./editor/post-image";
import { SelectionBubbleMenu } from "./editor/selection-bubble-menu";
import { SlashCommands } from "./editor/slash-command-extension";
import { TocBlock } from "./editor/toc-block";
import { useMediaInsert } from "@/components/media-library";
import { CodeBlockButton } from "@/components/tiptap-ui/code-block-button";
import { Button } from "@/components/ui/button";

type Props = {
  value: string;
  onChange: (html: string) => void;
  onEditorReady?: (editor: Editor | null) => void;
  onContentAi?: () => void;
};

export function PostEditor({ value, onChange, onEditorReady, onContentAi }: Props) {
  const { openForInsert } = useMediaInsert();
  const openForInsertRef = useRef(openForInsert);
  openForInsertRef.current = openForInsert;
  const contentAiRef = useRef(onContentAi);
  contentAiRef.current = onContentAi;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        paragraph: false,
        codeBlock: {
          HTMLAttributes: {
            class: "ps-code-block rounded-md border border-border bg-muted/80 p-3 text-[13px] leading-relaxed",
          },
        },
      }),
      ParagraphWithPreset,
      HeadingWithId.configure({ levels: [1, 2, 3] }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
        alignments: ["left", "center", "right", "justify"],
        defaultAlignment: null,
      }),
      Placeholder.configure({
        placeholder: "Type / to choose a block or // for Content AI",
        showOnlyWhenEditable: true,
        showOnlyCurrent: true,
      }),
      Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true }),
      PostImage.configure({ allowBase64: true }),
      TocBlock,
      FaqBlock,
      SlashCommands.configure({
        getOpenForInsert: () => openForInsertRef.current,
        getContentAi: () => contentAiRef.current?.(),
      }),
    ],
    content: value || "<p></p>",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          `max-w-none min-h-[320px] px-4 py-6 text-sm leading-relaxed focus:outline-none [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl [&_img]:rounded-md [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul_ul]:list-[circle] [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li]:pl-0.5 [&_blockquote]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground [&_pre.ps-code-block_code]:block [&_pre.ps-code-block_code]:whitespace-pre-wrap [&_pre.ps-code-block_code]:font-mono [&_pre.ps-code-block_code]:text-foreground ${POST_IMAGE_LAYOUT_CLASSES}`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    onEditorReady?.(editor);
    const onDestroy = () => onEditorReady?.(null);
    editor.on("destroy", onDestroy);
    return () => {
      editor.off("destroy", onDestroy);
      onEditorReady?.(null);
    };
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value && value !== current) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return <div className="min-h-[320px] rounded-md border border-dashed border-muted-foreground/40 p-4 text-sm text-muted-foreground">Loading editor…</div>;
  }

  return (
    <EditorContext.Provider value={{ editor }}>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2 border-b border-border bg-muted/30 px-2 py-1.5">
          <Button type="button" variant="secondary" size="sm" onClick={() => editor.chain().focus().insertOrUpdateToc().run()}>
            Table of contents
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => editor.chain().focus().insertFaqBlock().run()}>
            Add FAQ
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              openForInsertRef.current((url, meta) => {
                editor.chain().focus().setImage({ src: url, alt: meta?.alt ?? "", mediaAssetId: meta?.id ?? null }).run();
              });
            }}
          >
            Image
          </Button>
          <CodeBlockButton text="Code" showShortcut hideWhenUnavailable={false} />
        </div>
        <SelectionBubbleMenu editor={editor} />
        <ImageBubbleMenu editor={editor} />
        <FloatingMenu
          editor={editor}
          options={{ placement: "left-start", offset: 6 }}
          shouldShow={({ editor: ed }) => {
            const { empty, $anchor } = ed.state.selection;
            if (!empty) return false;
            const p = $anchor.parent;
            return p.type.name === "paragraph" && p.content.size === 0;
          }}
        >
          <Button
            type="button"
            size="icon"
            variant="default"
            className="h-7 w-7 shrink-0 rounded-sm shadow-md"
            title="Insert block"
            aria-label="Insert block"
            onClick={() => editor.chain().focus().insertContent("/").run()}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </FloatingMenu>
        <EditorContent editor={editor} />
      </div>
    </EditorContext.Provider>
  );
}
