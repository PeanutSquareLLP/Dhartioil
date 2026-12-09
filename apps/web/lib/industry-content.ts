import fs from "node:fs";
import path from "node:path";

/**
 * Industry landing pages. Each page's copy lives in one markdown file under
 * apps/web/content/industries/<slug>.md, so marketing can swap copy without code changes.
 *
 * Rules applied when rendering:
 * - Any "[need: ...]" note is an internal question and is NEVER rendered. A line that is only
 *   a [need:] note is dropped; inline notes are stripped. Sections left empty are dropped.
 * - "status: published" in front matter makes the page indexable and listed in the sitemap.
 *   Anything else (e.g. "draft, not published") renders with noindex and stays out of the sitemap.
 * - "## FAQ" is parsed into question/answer pairs (bold question line, answer below) for FAQPage JSON-LD.
 * - "[Demo form: ...]" marks where the demo form goes; the form itself is rendered above the fold.
 */

/** Markdown folders under apps/web/content. "guides" holds buyer guides served at /guides/<slug>. */
export type ContentCollection = "industries" | "cities" | "guides";

export type IndustryFaq = { question: string; answer: string };
export type IndustrySection = { heading: string; html: string };
export type RelatedLink = { href: string; label: string };
export type IndustryContent = {
  slug: string;
  /** Public path from front matter "slug:" (e.g. /industries/x or /crm-software-morbi). */
  path: string;
  relatedLinks: RelatedLink[];
  metaTitle: string;
  metaDescription: string;
  published: boolean;
  placeholder: boolean;
  /** Front matter "updated: YYYY-MM-DD" (last real content change), for sitemap lastmod and dateModified. */
  updated?: string;
  h1: string;
  introHtml: string;
  sections: IndustrySection[];
  faqs: IndustryFaq[];
  demoHeading: string;
  demoIntroHtml: string;
  demoFields: string[];
  footerNoteHtml: string;
};

const CONTENT_ROOT = path.join(process.cwd(), "content");
const DIR = path.join(CONTENT_ROOT, "industries");
const BANNED = [/kromb/i];

export function stripNeedNotes(md: string): string {
  return md
    .split("\n")
    .filter((line) => !/^\s*\[need:[^\]]*\]\s*$/i.test(line))
    .map((line) => line.replace(/\s*\[need:[^\]]*\]/gi, ""))
    .join("\n");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inline(s: string): string {
  let out = escapeHtml(s);
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, (_m, text: string, href: string) => {
    const local = href.replace(/^https:\/\/sas\.peanutsquare\.com/, "") || "/";
    const external = /^https?:/.test(local);
    return `<a href="${local}"${external ? ' target="_blank" rel="noopener"' : ""}>${text}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  return out;
}

export function markdownBlocksToHtml(md: string): string {
  const html: string[] = [];
  let list: string[] = [];
  let ordered = false;
  let para: string[] = [];
  const flushList = () => {
    const tag = ordered ? "ol" : "ul";
    if (list.length) html.push(`<${tag}>${list.map((li) => `<li>${inline(li)}</li>`).join("")}</${tag}>`);
    list = [];
  };
  const flushPara = () => {
    if (para.length) html.push(`<p>${inline(para.join(" "))}</p>`);
    para = [];
  };
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushList();
      flushPara();
      continue;
    }
    const oli = line.match(/^\s*\d+\.\s+(.*)$/);
    const li = oli ?? line.match(/^\s*[-*]\s+(.*)$/);
    if (li) {
      flushPara();
      if (list.length && ordered !== !!oli) flushList();
      ordered = !!oli;
      list.push(li[1] ?? "");
      continue;
    }
    const h = line.match(/^###\s+(.*)$/);
    if (h) {
      flushList();
      flushPara();
      html.push(`<h3>${inline(h[1] ?? "")}</h3>`);
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushList();
  flushPara();
  return html.join("\n");
}

const HEADER_KEYS = /^(slug|meta_title|meta_description|nav_label|status|placeholder|sources|related_links|title|description|updated)\s*:/i;

/**
 * Splits the internal header from the body. Tolerates a BOM, CRLF line endings, leading blank lines,
 * and "---", "+++" or "***" fences. If no fence is found, a leading run of known "key: value" lines is
 * still treated as header, so the header can never render as body text.
 */
function parseFrontMatter(raw: string): { meta: Record<string, string>; body: string } {
  const src = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const meta: Record<string, string> = {};
  const readLine = (line: string) => {
    const kv = line.match(/^\s*([a-zA-Z_]+)\s*[:=]\s*(.*)$/);
    if (kv?.[1]) meta[kv[1].toLowerCase()] = (kv[2] ?? "").trim().replace(/^"(.*)"$/, "$1");
  };
  const fenced = src.match(/^\s*(-{3,}|\+{3,}|\*{3,})[^\n]*\n([\s\S]*?)\n\s*\1\s*(?:\n|$)([\s\S]*)$/);
  if (fenced) {
    for (const line of (fenced[2] ?? "").split("\n")) readLine(line);
    return { meta, body: fenced[3] ?? "" };
  }
  const lines = src.split("\n");
  let i = 0;
  while (i < lines.length && (lines[i]?.trim() === "" || HEADER_KEYS.test(lines[i]?.trim() ?? ""))) {
    readLine(lines[i] ?? "");
    i++;
  }
  return { meta, body: lines.slice(i).join("\n") };
}

/** Strings that must never reach the page (internal header keys, review notes, banned names). */
export const FORBIDDEN_RENDERED = [/meta_title/i, /meta_description/i, /\bstatus:/i, /\bsources:/i, /\[need:/i, /kromb/i];

function parseFaqs(md: string): IndustryFaq[] {
  const faqs: IndustryFaq[] = [];
  const lines = md.split("\n");
  let current: IndustryFaq | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    const q = line.match(/^\*\*(.+\?)\*\*$/);
    if (q) {
      if (current?.answer) faqs.push(current);
      current = { question: q[1] ?? "", answer: "" };
      continue;
    }
    if (current && line) current.answer = current.answer ? `${current.answer} ${line}` : line;
  }
  if (current?.answer) faqs.push(current);
  return faqs.map((f) => ({ question: f.question, answer: f.answer.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*/g, "") }));
}

export function parseIndustryMarkdown(slug: string, src: string, collection: ContentCollection = "industries"): IndustryContent {
  const { meta, body: rawBody } = parseFrontMatter(src);
  const body = stripNeedNotes(rawBody);
  const parts = body.split(/^##\s+/m);
  const head = parts.shift() ?? "";
  const h1 = head.match(/^#\s+(.*)$/m)?.[1]?.trim() ?? slug;
  const introHtml = markdownBlocksToHtml(head.replace(/^#\s+.*$/m, ""));

  const sections: IndustrySection[] = [];
  let faqs: IndustryFaq[] = [];
  let demoHeading = "Request a demo";
  let demoIntroHtml = "";
  let demoFields: string[] = [];
  let footerNoteHtml = "";

  for (const part of parts) {
    const nl = part.indexOf("\n");
    const heading = (nl === -1 ? part : part.slice(0, nl)).trim();
    const content = nl === -1 ? "" : part.slice(nl + 1);
    if (/^faq/i.test(heading)) {
      faqs = parseFaqs(content);
      continue;
    }
    if (/demo/i.test(heading)) {
      demoHeading = heading;
      const fields = content.match(/\[Demo form:\s*([^\]]+)\]/i)?.[1];
      if (fields) demoFields = fields.split("·").map((f) => f.trim()).filter(Boolean);
      const rest = content
        .split("\n")
        .filter((l) => !/\[Demo form:/i.test(l) && !/Request Demo\*\*/i.test(l));
      const note = rest.filter((l) => /^\*[^*].*\*$/.test(l.trim()));
      footerNoteHtml = markdownBlocksToHtml(note.join("\n"));
      demoIntroHtml = markdownBlocksToHtml(rest.filter((l) => !note.includes(l)).join("\n"));
      continue;
    }
    const html = markdownBlocksToHtml(content);
    if (html.replace(/<[^>]+>/g, "").trim()) sections.push({ heading, html });
  }

  const relatedLinks: RelatedLink[] = (meta.related_links ?? "")
    .split(";")
    .map((pair) => pair.split("|").map((x) => x.trim()))
    .filter((pair): pair is [string, string] => pair.length === 2 && /^\/[a-z0-9/-]*$/.test(pair[0] ?? "") && !!pair[1])
    .map(([href, label]) => ({ href, label }));
  const content: IndustryContent = {
    slug,
    path: /^\/[a-z0-9/-]+$/.test(meta.slug ?? "") ? (meta.slug as string) : `/${collection}/${slug}`,
    relatedLinks,
    metaTitle: meta.meta_title ?? h1,
    metaDescription: meta.meta_description ?? "",
    published: /^published\b/i.test(meta.status ?? ""),
    placeholder: /^true$/i.test(meta.placeholder ?? ""),
    updated: /^\d{4}-\d{2}-\d{2}$/.test(meta.updated ?? "") ? meta.updated : undefined,
    h1,
    introHtml,
    sections,
    faqs,
    demoHeading,
    demoIntroHtml,
    demoFields,
    footerNoteHtml,
  };
  const { metaTitle: _t, metaDescription: _d, updated: _u, ...rendered } = content;
  const serialized = JSON.stringify(rendered);
  for (const re of [...FORBIDDEN_RENDERED, ...BANNED]) {
    if (re.test(serialized)) throw new Error(`Forbidden text ${re} would render on page ${slug}`);
  }
  return content;
}

export function listIndustrySlugs(collection: ContentCollection = "industries"): string[] {
  const dir = path.join(CONTENT_ROOT, collection);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""))
    .sort();
}

export function getIndustryContent(slug: string, collection: ContentCollection = "industries"): IndustryContent | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const file = path.join(collection === "industries" ? DIR : path.join(CONTENT_ROOT, collection), `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  return parseIndustryMarkdown(slug, fs.readFileSync(file, "utf8"), collection);
}

/** Published pages of one collection, in file-name order. */
export function getPublishedContent(collection: ContentCollection): IndustryContent[] {
  return listIndustrySlugs(collection)
    .map((slug) => getIndustryContent(slug, collection))
    .filter((page): page is IndustryContent => page?.published === true);
}
