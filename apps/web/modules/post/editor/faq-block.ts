import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { FaqBlockView } from "./faq-block-view";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    faqBlock: {
      insertFaqBlock: () => ReturnType;
    };
  }
}

/**
 * Editable FAQ: two paragraphs (question, then answer) inside a wrapper.
 * Serialized as `<div data-ps-faq-block data-ps-faq-image?="…">…</div>` for FAQPage / AEO extraction.
 */
export const FaqBlock = Node.create({
  name: "faqBlock",
  group: "block",
  content: "paragraph paragraph",
  defining: true,
  isolating: true,
  draggable: true,

  addAttributes() {
    return {
      imageUrl: {
        default: "",
        renderHTML: (attrs) => {
          const v = String(attrs.imageUrl ?? "").trim();
          return v ? { "data-ps-faq-image": v } : {};
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-ps-faq-block]",
        getAttrs: (el) => {
          if (!(el instanceof HTMLElement)) return false;
          return { imageUrl: el.getAttribute("data-ps-faq-image") ?? "" };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-ps-faq-block": "", class: "ps-faq-block" }, HTMLAttributes), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FaqBlockView);
  },

  addCommands() {
    return {
      insertFaqBlock:
        () =>
        ({ chain }) =>
          chain()
            .focus()
            .insertContent({
              type: this.name,
              attrs: { imageUrl: "" },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "What question do readers ask?" }],
                },
                {
                  type: "paragraph",
                  content: [
                    {
                      type: "text",
                      text: "Write a clear, factual answer (1–3 sentences) for AEO and FAQ rich results.",
                    },
                  ],
                },
              ],
            })
            .run(),
    };
  },
});
