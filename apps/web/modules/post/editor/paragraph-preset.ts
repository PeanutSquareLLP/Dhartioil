import Paragraph from "@tiptap/extension-paragraph";

export type TextPreset = "small" | "medium" | "large" | "xl";

const presetClass: Record<TextPreset, string> = {
  small: "ps-text-preset-sm text-sm",
  medium: "ps-text-preset-md text-base",
  large: "ps-text-preset-lg text-lg",
  xl: "ps-text-preset-xl text-xl",
};

export const ParagraphWithPreset = Paragraph.extend({
  name: "paragraph",

  addAttributes() {
    return {
      ...this.parent?.(),
      textPreset: {
        default: null as string | null,
        parseHTML: (element) => element.getAttribute("data-text-preset"),
        renderHTML: (attributes) => {
          const v = attributes.textPreset as TextPreset | null | undefined;
          if (!v || !presetClass[v]) return {};
          return {
            "data-text-preset": v,
            class: presetClass[v],
          };
        },
      },
    };
  },
});

export function presetLabel(p: string | null | undefined): TextPreset | null {
  if (p === "small" || p === "medium" || p === "large" || p === "xl") return p;
  return null;
}
