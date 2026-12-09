import "@tiptap/extension-image";

declare module "@tiptap/extension-image" {
  interface SetImageOptions {
    /** CMS media row id, serialized as `data-ps-media-id` on the image node. */
    mediaAssetId?: string | null;
  }
}
