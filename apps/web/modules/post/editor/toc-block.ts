import { Node, mergeAttributes } from "@tiptap/core";
import { slugifyHeading } from "./slugify";

export type TocItem = { slug: string; text: string };

function collectTocItems(html: string): TocItem[] {
  const items: TocItem[] = [];
  const re = /<h([2-3])[^>]*(?:id=["']([^"']*)["'])?[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const rawId = m[2]?.trim();
    const inner = m[3] ?? "";
    const text = inner.replace(/<[^>]+>/g, "").trim();
    if (!text) continue;
    const slug = rawId || slugifyHeading(text);
    items.push({ slug, text });
  }
  return items;
}

function readTocFromNav(el: HTMLElement): TocItem[] {
  const out: TocItem[] = [];
  el.querySelectorAll("ul li a").forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    const slug = href.replace(/^#/, "");
    const text = a.textContent?.trim() ?? "";
    if (slug && text) out.push({ slug, text });
  });
  return out;
}

export const TocBlock = Node.create({
  name: "tocBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      itemsJson: {
        default: "[]",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'nav.ps-toc[data-ps-toc="true"]',
        getAttrs: (element) => {
          const items = readTocFromNav(element as HTMLElement);
          return { itemsJson: JSON.stringify(items) };
        },
      },
      {
        tag: "nav.ps-toc[data-ps-toc]",
        getAttrs: (element) => {
          const items = readTocFromNav(element as HTMLElement);
          return { itemsJson: JSON.stringify(items) };
        },
      },
    ];
  },

  renderHTML({ node }) {
    let items: TocItem[] = [];
    try {
      items = JSON.parse((node.attrs.itemsJson as string) || "[]") as TocItem[];
    } catch {
      items = [];
    }
    const lis = items.map((item) => ["li", {}, ["a", { href: `#${item.slug}` }, item.text]] as const);
    return [
      "nav",
      mergeAttributes({ class: "ps-toc", "data-ps-toc": "true" }),
      ["p", {}, ["strong", {}, "Table of Contents"]],
      ["ul", {}, ...lis],
    ];
  },

  addCommands() {
    return {
      insertOrUpdateToc:
        () =>
        ({ editor, chain, state, dispatch }) => {
          const html = editor.getHTML();
          const items = collectTocItems(html);
          if (items.length === 0) {
            return false;
          }
          const json = JSON.stringify(items);

          let tocPos: number | null = null;
          state.doc.descendants((node, pos) => {
            if (tocPos !== null) return false;
            if (node.type.name === "tocBlock") {
              tocPos = pos;
              return false;
            }
          });

          if (tocPos !== null) {
            if (!dispatch) return true;
            const tr = state.tr.setNodeMarkup(tocPos, undefined, { itemsJson: json });
            dispatch(tr);
            return true;
          }

          return chain().focus().insertContent({ type: this.name, attrs: { itemsJson: json } }).run();
        },
    };
  },
});
