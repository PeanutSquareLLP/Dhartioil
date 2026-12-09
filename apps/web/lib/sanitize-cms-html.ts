import { JSDOM } from "jsdom";
import { safeJsonLdHtml, stripActiveMarkup } from "@/lib/sanitize-html-dom";

export { safeJsonLdHtml };

/**
 * Server-side cleanup for article HTML. Layout tags stay.
 * Scripts, SVG, and event handlers are removed before the browser sees the page.
 */
export function sanitizeCmsHtml(html: string): string {
  if (!html) return "";
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`);
  return stripActiveMarkup(dom.window.document);
}
