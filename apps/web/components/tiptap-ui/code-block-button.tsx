"use client";

import type { Editor } from "@tiptap/core";
import { EditorContext } from "@tiptap/react";
import { Code2 } from "lucide-react";
import { useContext } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CodeBlockButtonProps = {
  /** When omitted, uses `editor` from `EditorContext` if present. */
  editor?: Editor | null;
  text?: string;
  hideWhenUnavailable?: boolean;
  showShortcut?: boolean;
  onToggled?: () => void;
};

/**
 * Minimal code-block control compatible with the Tiptap UI docs pattern.
 * @see https://tiptap.dev/docs/ui-components/components/code-block-button
 */
export function CodeBlockButton({
  editor: editorProp,
  text = "Code",
  hideWhenUnavailable = false,
  showShortcut = false,
  onToggled,
}: CodeBlockButtonProps) {
  const ctx = useContext(EditorContext);
  const editor = editorProp ?? ctx?.editor ?? null;

  if (!editor) return null;

  const canRun = editor.can().chain().focus().toggleCodeBlock().run();
  if (hideWhenUnavailable && !canRun) return null;

  return (
    <Button
      type="button"
      variant={editor.isActive("codeBlock") ? "default" : "secondary"}
      size="sm"
      className={cn("gap-1.5", showShortcut && "pr-2")}
      disabled={!canRun}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        const ok = editor.chain().focus().toggleCodeBlock().run();
        if (ok) onToggled?.();
      }}
    >
      <Code2 className="size-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </Button>
  );
}

export { EditorContext };
