import Heading from "@tiptap/extension-heading";
import { mergeAttributes } from "@tiptap/core";
import { slugifyHeading } from "./slugify";

export const HeadingWithId = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute("id"),
        renderHTML: (attributes) => {
          if (!attributes.id) {
            return {};
          }
          return { id: attributes.id as string };
        },
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const level = node.attrs.level;
    const id = (node.attrs.id as string | null) || slugifyHeading(node.textContent);
    return [`h${level}`, mergeAttributes(HTMLAttributes, { id }), 0];
  },
});
