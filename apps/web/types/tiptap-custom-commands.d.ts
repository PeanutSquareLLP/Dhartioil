import "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tocBlock: {
      insertOrUpdateToc: () => ReturnType;
    };
    faqBlock: {
      insertFaqBlock: () => ReturnType;
    };
  }
}
