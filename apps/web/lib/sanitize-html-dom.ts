const DROP_TAGS = new Set([
  "script",
  "svg",
  "math",
  "iframe",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "noscript",
  "template",
  "applet",
  "foreignobject",
]);

/**
 * Removes script, SVG, and event-handler markup from an already-parsed document.
 * Does not load a parser, so both the server and the browser can call it.
 */
export function stripActiveMarkup(document: Document): string {
  for (const tag of DROP_TAGS) {
    document.querySelectorAll(tag).forEach((node) => node.remove());
  }

  document.body.querySelectorAll("*").forEach((el) => {
    for (const attrName of [...el.getAttributeNames()]) {
      const name = attrName.toLowerCase();
      const value = el.getAttribute(attrName) ?? "";
      if (name.startsWith("on") || name === "srcdoc") {
        el.removeAttribute(attrName);
        continue;
      }
      if (name === "style" && /expression\s*\(|javascript:|vbscript:|@import|-moz-binding|behavior\s*:/i.test(value)) {
        el.removeAttribute(attrName);
        continue;
      }
      if (isUrlAttribute(name) && isUnsafeUrl(value)) {
        el.removeAttribute(attrName);
      }
    }
  });

  return document.body.innerHTML;
}

/** Keeps JSON-LD from closing the surrounding script tag. */
export function safeJsonLdHtml(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function isUrlAttribute(name: string): boolean {
  return (
    name === "href" ||
    name === "src" ||
    name === "srcset" ||
    name === "xlink:href" ||
    name === "action" ||
    name === "formaction" ||
    name === "poster"
  );
}

function isUnsafeUrl(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.startsWith("javascript:") || trimmed.startsWith("vbscript:")) return true;
  if (trimmed.startsWith("data:")) {
    return !/^data:image\/(?:png|jpeg|jpg|gif|webp);/i.test(trimmed);
  }
  return false;
}
