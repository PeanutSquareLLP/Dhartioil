import Image from "@tiptap/extension-image";

export type PostImageAlign = "left" | "center" | "right";
export type PostImageWidth = "default" | "wide" | "full";
export type PostImageShape = "default" | "rounded";
/** Stored on `data-ps-aspect`; layout CSS lives in `globals.css` under `.ps-post-content-images`. */
export type PostImageAspect = "original" | "square" | "four-three" | "sixteen-nine";

/**
 * Wrapper class for TipTap and blog HTML bodies. Image layout uses plain CSS (quoted attribute
 * selectors) so Tailwind never emits invalid selectors for aspect values.
 */
export const POST_IMAGE_LAYOUT_CLASSES = "ps-post-content-images";

const alignValues: PostImageAlign[] = ["left", "center", "right"];
const widthValues: PostImageWidth[] = ["default", "wide", "full"];
const shapeValues: PostImageShape[] = ["default", "rounded"];
const aspectValues: PostImageAspect[] = ["original", "square", "four-three", "sixteen-nine"];

/** Map legacy aspect attribute values to current tokens. */
function normalizeAspectRaw(v: string | null): string | null {
  if (!v) return null;
  if (v === "1x1") return "square";
  if (v === "4x3") return "four-three";
  if (v === "16x9") return "sixteen-nine";
  return v;
}

function parseAlign(v: string | null): PostImageAlign {
  if (v && alignValues.includes(v as PostImageAlign)) return v as PostImageAlign;
  return "center";
}

function parseWidth(v: string | null): PostImageWidth {
  if (v && widthValues.includes(v as PostImageWidth)) return v as PostImageWidth;
  return "default";
}

function parseShape(v: string | null): PostImageShape {
  if (v && shapeValues.includes(v as PostImageShape)) return v as PostImageShape;
  return "default";
}

function parseAspect(v: string | null): PostImageAspect {
  const n = normalizeAspectRaw(v);
  if (n && aspectValues.includes(n as PostImageAspect)) return n as PostImageAspect;
  return "original";
}

export const PostImage = Image.extend({
  name: "image",

  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: "center" as PostImageAlign,
        parseHTML: (el) => parseAlign(el.getAttribute("data-ps-align")),
        renderHTML: (attrs) => {
          const v = (attrs.align as PostImageAlign) ?? "center";
          return { "data-ps-align": v };
        },
      },
      width: {
        default: "default" as PostImageWidth,
        parseHTML: (el) => parseWidth(el.getAttribute("data-ps-width")),
        renderHTML: (attrs) => {
          const v = (attrs.width as PostImageWidth) ?? "default";
          if (v === "default") return {};
          return { "data-ps-width": v };
        },
      },
      shape: {
        default: "default" as PostImageShape,
        parseHTML: (el) => parseShape(el.getAttribute("data-ps-shape")),
        renderHTML: (attrs) => {
          const v = (attrs.shape as PostImageShape) ?? "default";
          if (v === "default") return {};
          return { "data-ps-shape": v };
        },
      },
      aspect: {
        default: "original" as PostImageAspect,
        parseHTML: (el) => parseAspect(el.getAttribute("data-ps-aspect")),
        renderHTML: (attrs) => {
          const v = (attrs.aspect as PostImageAspect) ?? "original";
          if (v === "original") return {};
          return { "data-ps-aspect": v };
        },
      },
      mediaAssetId: {
        default: null as string | null,
        parseHTML: (el) => el.getAttribute("data-ps-media-id"),
        renderHTML: (attrs) => {
          const id = (attrs.mediaAssetId as string | null | undefined)?.trim();
          if (!id) return {};
          return { "data-ps-media-id": id };
        },
      },
    };
  },
});
