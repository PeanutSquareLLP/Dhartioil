import { JSDOM } from "jsdom";

const SVG_NS = "http://www.w3.org/2000/svg";
const XMLNS_NS = "http://www.w3.org/2000/xmlns/";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const XML_NS = "http://www.w3.org/XML/1998/namespace";

const DROP_SUBTREE = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "image",
  "use",
  "audio",
  "video",
  "canvas",
  "set",
  "animate",
  "animatetransform",
  "animatemotion",
  "handler",
  "discard",
  "mpath",
  "font",
  "font-face",
  "font-face-src",
  "font-face-uri",
]);

const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

/** Executable forms of script, including encoded, commented, and spaced variants. */
const ACTIVE_SCRIPT =
  /<script[\s>/]|<\/script|javascript:|vbscript:|livescript:|mocha:|expression\(|@import|behavior:|-moz-binding|data:text\/html|data:image\/svg|data:application\/(?:xml|xhtml)|eval\(|settimeout\(|setinterval\(|newfunction\(|document\.cookie|document\.write|window\.location|alert\(|on(?:abort|auxclick|beforeinput|blur|change|click|compositionend|compositionstart|compositionupdate|contextmenu|copy|cut|dblclick|drag|dragend|dragenter|dragleave|dragover|dragstart|drop|error|focus|focusin|focusout|input|keydown|keypress|keyup|load|loadeddata|loadedmetadata|loadstart|mousedown|mouseenter|mouseleave|mousemove|mouseout|mouseover|mouseup|paste|pause|play|playing|pointercancel|pointerdown|pointerenter|pointerleave|pointermove|pointerout|pointerover|pointerup|progress|reset|resize|scroll|seeked|seeking|select|submit|toggle|touchcancel|touchend|touchmove|touchstart|unload|wheel|begin|end|repeat|start)=/;

/** Matches the SVG XSS guide: keep a logo-sized allowlist and reject the rest. */
export const SVG_UPLOAD_ERROR =
  "This SVG could not be accepted. Remove scripts, embedded HTML, and external links, or upload a PNG.";

export const SVG_TOO_LARGE_ERROR = "SVG files must be 1 MB or smaller.";

const MAX_BYTES = 1024 * 1024;
const MAX_ELEMENTS = 4000;
const MAX_DEPTH = 24;
const MAX_PATH_LENGTH = 100_000;
const MAX_STYLE_LENGTH = 20_000;

const ALLOWED_ELEMENTS = new Set([
  "svg",
  "g",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "defs",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask",
  "title",
  "desc",
  "style",
]);

const PAINT_ATTRS = new Set(["fill", "stroke", "stop-color", "color"]);
const LENGTH_ATTRS = new Set([
  "width",
  "height",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "stroke-width",
  "stroke-miterlimit",
  "stroke-dashoffset",
]);

/**
 * Server-side SVG intake from https://www.svggenie.com/blog/svg-xss-sanitize-guide
 * Parse as XML, reject DOCTYPE and foreign namespaces, then store only the allowlisted tree.
 */
export function sanitizeUploadedSvg(buf: Buffer): Buffer {
  if (buf.length > MAX_BYTES) throw new Error(SVG_TOO_LARGE_ERROR);
  if (buf.includes(0)) throw new Error(SVG_UPLOAD_ERROR);

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    throw new Error(SVG_UPLOAD_ERROR);
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (/<!doctype|<!entity|<\?xml-stylesheet/i.test(text)) throw new Error(SVG_UPLOAD_ERROR);
  assertNoScript(text);
  if (!/<\s*svg[\s>/]/i.test(text)) throw new Error(SVG_UPLOAD_ERROR);

  const dom = new JSDOM(text, {
    contentType: "image/svg+xml",
    includeNodeLocations: false,
  });
  const document = dom.window.document;
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || root.namespaceURI !== SVG_NS || document.querySelector("parsererror")) {
    throw new Error(SVG_UPLOAD_ERROR);
  }

  let seen = 0;
  assertSvgTree(root, 0, () => {
    seen += 1;
    if (seen > MAX_ELEMENTS) throw new Error(SVG_UPLOAD_ERROR);
  });

  const serialized = serializeElement(root);
  if (!serialized.startsWith("<svg")) throw new Error(SVG_UPLOAD_ERROR);
  assertNoScript(serialized);
  return Buffer.from(serialized, "utf8");
}

function assertNoScript(value: string): void {
  if (ACTIVE_SCRIPT.test(normalizeForScan(value))) throw new Error(SVG_UPLOAD_ERROR);
}

function normalizeForScan(value: string): string {
  let current = value.normalize("NFKC");
  for (let pass = 0; pass < 5; pass += 1) {
    const next = decodeCssEscapes(decodePercent(decodeEntities(current)))
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(INVISIBLE, "")
      .replace(/\\/g, "")
      .normalize("NFKC")
      .toLowerCase();
    if (next === current) break;
    current = next;
  }
  return current.replace(/\s+/g, "");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => codePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, dec: string) => codePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function decodePercent(value: string): string {
  return value.replace(/%(?![0-9a-f]{2})/gi, "%25").replace(/%([0-9a-f]{2})/gi, (_, hex: string) => {
    const code = Number.parseInt(hex, 16);
    return code < 128 ? String.fromCharCode(code) : `%${hex}`;
  });
}

function decodeCssEscapes(value: string): string {
  return value.replace(/\\([0-9a-f]{1,6})[ \t]?/gi, (_, hex: string) => codePoint(Number.parseInt(hex, 16)));
}

function codePoint(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "";
  return String.fromCodePoint(code);
}

function canonicalToken(value: string): string {
  return value.normalize("NFKC").replace(INVISIBLE, "").toLowerCase();
}

function assertSvgTree(el: Element, depth: number, count: () => void): void {
  count();
  if (depth > MAX_DEPTH) throw new Error(SVG_UPLOAD_ERROR);
  if (el.namespaceURI !== SVG_NS) throw new Error(SVG_UPLOAD_ERROR);
  for (const attr of [...el.attributes]) {
    const ns = attr.namespaceURI;
    if (ns && ns !== SVG_NS && ns !== XMLNS_NS && ns !== XLINK_NS && ns !== XML_NS) {
      throw new Error(SVG_UPLOAD_ERROR);
    }
  }
  for (const child of [...el.children]) assertSvgTree(child, depth + 1, count);
}

function serializeElement(el: Element): string {
  const name = el.localName;
  const token = canonicalToken(name);
  if (token.includes("script")) throw new Error(SVG_UPLOAD_ERROR);
  if (!ALLOWED_ELEMENTS.has(name)) {
    if (DROP_SUBTREE.has(token)) return "";
    return [...el.children].map((child) => serializeElement(child)).join("");
  }
  if ((name === "style" || name === "title" || name === "desc") && el.children.length > 0) {
    throw new Error(SVG_UPLOAD_ERROR);
  }

  if (name === "style" || name === "title" || name === "desc") {
    const text = textContent(el, name);
    if (!text) return "";
    return `<${name}>${text}</${name}>`;
  }

  const attrs = serializeAttributes(el, name);
  const inner = [...el.children].map((child) => serializeElement(child)).join("");
  if (name === "svg") {
    return `<svg xmlns="${SVG_NS}"${attrs}>${inner}</svg>`;
  }
  return `<${name}${attrs}>${inner}</${name}>`;
}

function serializeAttributes(el: Element, elementName: string): string {
  const parts: string[] = [];
  for (const attr of [...el.attributes]) {
    if (attr.namespaceURI === XMLNS_NS || attr.localName === "xmlns") continue;
    const safe = safeAttribute(elementName, attr.localName, attr.value);
    if (!safe) continue;
    parts.push(` ${safe.name}="${escapeXml(safe.value)}"`);
  }
  return parts.join("");
}

function safeAttribute(elementName: string, name: string, value: string): { name: string; value: string } | null {
  assertNoScript(name);
  assertNoScript(value);
  if (/^on/i.test(name) || canonicalToken(name).includes("script")) throw new Error(SVG_UPLOAD_ERROR);
  if (name === "href" || name.toLowerCase() === "xlink:href") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > (name === "d" ? MAX_PATH_LENGTH : name === "style" ? MAX_STYLE_LENGTH : 2000)) {
    return null;
  }
  if (hasActivePayload(trimmed)) return null;

  if (name === "id" && elementName !== "style") {
    return /^[A-Za-z_][\w:.-]{0,80}$/.test(trimmed) ? { name, value: trimmed } : null;
  }
  if (name === "class") {
    return /^[A-Za-z_][\w\-:. ]{0,200}$/.test(trimmed) ? { name, value: trimmed } : null;
  }
  if (name === "viewBox") return /^-?\d*\.?\d+(?:[\s,]+-?\d*\.?\d+){3}$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "d") return isSafePath(trimmed) ? { name, value: trimmed } : null;
  if (name === "points") return /^[\d\s,eE.+-]+$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "transform" || name === "gradientTransform") return isSafeTransform(trimmed) ? { name, value: trimmed } : null;
  if (name === "style") return isSafeStyle(trimmed) ? { name, value: trimmed } : null;
  if (PAINT_ATTRS.has(name)) return isSafePaint(trimmed) ? { name, value: trimmed } : null;
  if (name === "clip-path" || name === "mask") return isLocalPaintUrl(trimmed) ? { name, value: trimmed } : null;
  if (LENGTH_ATTRS.has(name)) return /^-?\d*\.?\d+(?:px|em|rem|%)?$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "opacity" || name === "fill-opacity" || name === "stroke-opacity" || name === "stop-opacity" || name === "offset") {
    return /^-?\d*\.?\d+%?$/.test(trimmed) ? { name, value: trimmed } : null;
  }
  if (name === "stroke-dasharray") return /^[\d\s,%.]+$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "stroke-linecap") return /^(?:butt|round|square)$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "stroke-linejoin") return /^(?:miter|round|bevel)$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "fill-rule" || name === "clip-rule") return /^(?:nonzero|evenodd)$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "display") return /^(?:inline|block|none)$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "visibility") return /^(?:visible|hidden)$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "preserveAspectRatio") return /^[A-Za-z0-9\s]+$/.test(trimmed) ? { name, value: trimmed } : null;
  if (name === "gradientUnits" || name === "clipPathUnits" || name === "maskUnits" || name === "maskContentUnits") {
    return /^(?:userSpaceOnUse|objectBoundingBox)$/.test(trimmed) ? { name, value: trimmed } : null;
  }
  if (name === "spreadMethod") return /^(?:pad|reflect|repeat)$/.test(trimmed) ? { name, value: trimmed } : null;
  return null;
}

function textContent(el: Element, name: string): string {
  const text = el.textContent ?? "";
  assertNoScript(text);
  if (name === "style") {
    if (!isSafeStyle(text) || text.length > MAX_STYLE_LENGTH) return "";
    return escapeXml(text);
  }
  if (text.length > 500 || /[<>]/.test(text)) return "";
  return escapeXml(text);
}

function isSafePath(value: string): boolean {
  return value.length <= MAX_PATH_LENGTH && /^[MmZzLlHhVvCcSsQqTtAa0-9eE.,\s+-]+$/.test(value);
}

function isSafeTransform(value: string): boolean {
  if (value.length > 2000 || hasActivePayload(value)) return false;
  return /^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\(\s*-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?:[\s,]+-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)*\s*\)\s*)+$/i.test(
    value,
  );
}

function isSafeStyle(value: string): boolean {
  if (!value.trim() || value.length > MAX_STYLE_LENGTH) return false;
  if (hasActivePayload(value) || /[<>]/.test(value)) return false;
  return true;
}

function isLocalPaintUrl(value: string): boolean {
  return /^url\(\s*#(?:[A-Za-z_][\w:.-]*)\s*\)$/.test(value);
}

function isSafePaint(value: string): boolean {
  if (isLocalPaintUrl(value) || /^(?:none|currentColor)$/i.test(value)) return true;
  if (/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)) return true;
  if (/^(?:rgb|rgba|hsl|hsla)\(\s*[\d.%\s,/+-]+\)$/i.test(value)) return true;
  return /^[a-zA-Z]{3,20}$/.test(value);
}

function hasActivePayload(value: string): boolean {
  return /javascript:|vbscript:|data:|expression\s*\(|@import|-moz-binding|behavior\s*:|url\s*\(\s*(?!['"]?\s*#)/i.test(value);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
