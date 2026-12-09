import type { Editor } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";

export function getBlockAround(editor: Editor, pos: number) {
  const { doc } = editor.state;
  const $pos = doc.resolve(pos);
  for (let d = $pos.depth; d > 0; d--) {
    if ($pos.node(d - 1).type.name === "doc") {
      const node = $pos.node(d);
      const start = $pos.before(d);
      const end = $pos.after(d);
      return { node, start, end };
    }
  }
  return null;
}

export function blockStart(doc: Editor["state"]["doc"], index: number): number {
  let p = 1;
  for (let k = 0; k < index; k++) {
    p += doc.child(k).nodeSize;
  }
  return p;
}

export function moveBlockVertical(editor: Editor, dir: "up" | "down"): boolean {
  const { state } = editor;
  const pos = state.selection.from;
  const $pos = state.doc.resolve(pos);
  const i = $pos.index(0);
  const doc = state.doc;
  if (dir === "up" && i === 0) return false;
  if (dir === "down" && i >= doc.childCount - 1) return false;

  let start: number;
  let end: number;
  let frag: Fragment;

  if (dir === "up") {
    start = blockStart(doc, i - 1);
    end = blockStart(doc, i) + doc.child(i).nodeSize;
    frag = Fragment.fromArray([doc.child(i) as any, doc.child(i - 1) as any]);
  } else {
    start = blockStart(doc, i);
    end = blockStart(doc, i + 1) + doc.child(i + 1).nodeSize;
    frag = Fragment.fromArray([doc.child(i + 1) as any, doc.child(i) as any]);
  }

  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.replaceWith(start, end, frag as any);
      return true;
    })
    .run();
}
