/**
 * Generic contract so Page / Service / CaseStudy editors can reuse the same shell later.
 * Post form implements this inline today; extract a class when you add a second entity.
 */
export type ContentEntityKind = "post" | "page" | "service" | "caseStudy" | "other";

export type ContentEditorSavePayload = Record<string, unknown>;

export type ContentEditorAdapter = {
  kind: ContentEntityKind;
  id?: string;
  /** Human label for analytics / debugging */
  label: string;
};
