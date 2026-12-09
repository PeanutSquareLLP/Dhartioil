import type { Editor, JSONContent, Range } from "@tiptap/core";
import type { LucideIcon } from "lucide-react";
import {
  Code2,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  ListTree,
  Minus,
  Sparkles,
  TextQuote,
} from "lucide-react";

export type OpenForInsert = (onSelect: (url: string, meta?: { alt?: string; id?: string }) => void) => void;

export type SlashCommandItem = {
  title: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  run: (ctx: { editor: Editor; range: Range }) => void;
};

/**
 * Delete the `/query` range first, then run follow-up commands on the next microtask so the
 * suggestion plugin finishes its transaction; otherwise toggle/insert commands often no-op.
 */
function afterSlashRangeRemoved(editor: Editor, range: Range, apply: (ed: Editor) => void) {
  editor.chain().focus().deleteRange(range).run();
  queueMicrotask(() => {
    if (editor.isDestroyed) return;
    apply(editor);
  });
}

const emptyBulletList: JSONContent = {
  type: "bulletList",
  content: [
    {
      type: "listItem",
      content: [{ type: "paragraph" }],
    },
  ],
};

const emptyOrderedList: JSONContent = {
  type: "orderedList",
  content: [
    {
      type: "listItem",
      content: [{ type: "paragraph" }],
    },
  ],
};

const emptyBlockquote: JSONContent = {
  type: "blockquote",
  content: [{ type: "paragraph" }],
};

export function buildSlashCommandItems(getOpenForInsert: () => OpenForInsert): SlashCommandItem[] {
  return [
    {
      title: "Paragraph",
      description: "Plain text block",
      keywords: ["text", "paragraph", "p", "body"],
      icon: FileText,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setParagraph().run();
      },
    },
    {
      title: "Code block",
      description: "Monospace code snippet",
      keywords: ["code", "pre", "snippet", "javascript", "typescript", "bash", "json", "html", "source"],
      icon: Code2,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      },
    },
    {
      title: "Heading 1",
      description: "Large section title",
      keywords: ["h1", "title", "heading"],
      icon: Heading1,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run();
      },
    },
    {
      title: "Heading 2",
      description: "Medium section title",
      keywords: ["h2", "subtitle", "heading"],
      icon: Heading2,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run();
      },
    },
    {
      title: "Heading 3",
      description: "Small section title",
      keywords: ["h3", "heading"],
      icon: Heading3,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run();
      },
    },
    {
      title: "Bullet list",
      description: "Unordered list",
      keywords: ["ul", "bullet", "list", "unordered"],
      icon: List,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().insertContent(emptyBulletList).run();
        });
      },
    },
    {
      title: "Numbered list",
      description: "Ordered list",
      keywords: ["ol", "numbered", "ordered", "list"],
      icon: ListOrdered,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().insertContent(emptyOrderedList).run();
        });
      },
    },
    {
      title: "Quote",
      description: "Blockquote",
      keywords: ["blockquote", "citation", "pullquote"],
      icon: TextQuote,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().insertContent(emptyBlockquote).run();
        });
      },
    },
    {
      title: "Separator",
      description: "Horizontal rule",
      keywords: ["hr", "divider", "line", "horizontal", "---"],
      icon: Minus,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().setHorizontalRule().run();
        });
      },
    },
    {
      title: "Image",
      description: "Upload or pick from library",
      keywords: ["photo", "picture", "img", "media"],
      icon: ImageIcon,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          getOpenForInsert()((url, meta) => {
            if (ed.isDestroyed) return;
            ed.chain().focus().setImage({ src: url, alt: meta?.alt ?? "", mediaAssetId: meta?.id ?? null }).run();
          });
        });
      },
    },
    {
      title: "Table of contents",
      description: "From headings in the post",
      keywords: ["toc", "outline", "summary", "nav"],
      icon: ListTree,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().insertOrUpdateToc().run();
        });
      },
    },
    {
      title: "FAQ",
      description: "Question and answer block",
      keywords: ["faq", "question", "answer", "schema"],
      icon: Sparkles,
      run: ({ editor, range }) => {
        afterSlashRangeRemoved(editor, range, (ed) => {
          ed.chain().focus().insertFaqBlock().run();
        });
      },
    },
  ];
}

/** Shown when the document contains `//` before the cursor (second slash of //). */
export function buildAiSlashItems(onContentAi?: () => void): SlashCommandItem[] {
  if (!onContentAi) return [];
  return [
    {
      title: "Content AI",
      description: "Generate draft from title & editor context",
      keywords: ["ai", "gpt", "draft", "content", "//"],
      icon: Sparkles,
      run: ({ editor, range }) => {
        const from = Math.max(0, range.from - 2);
        editor.chain().focus().deleteRange({ from, to: range.to }).run();
        queueMicrotask(() => {
          if (!editor.isDestroyed) onContentAi();
        });
      },
    },
  ];
}

export function filterSlashItems(items: SlashCommandItem[], query: string | null | undefined): SlashCommandItem[] {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    if (item.title.toLowerCase().includes(q)) return true;
    if (item.description.toLowerCase().includes(q)) return true;
    return item.keywords.some((k) => k.includes(q));
  });
}
