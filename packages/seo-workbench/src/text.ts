/** Plain text from HTML (rough). */
export function stripHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function slugContainsKeyword(slug: string, keyword: string): boolean {
  const k = normalizeKeyword(keyword);
  if (!k) return false;
  const s = slug.toLowerCase().replace(/-/g, " ");
  return s.includes(k) || slug.toLowerCase().includes(k.replace(/\s+/g, "-"));
}

export function normalizeKeyword(keyword: string): string {
  return keyword.trim().toLowerCase();
}

export function keywordInText(text: string, keyword: string): boolean {
  const k = normalizeKeyword(keyword);
  if (!k) return false;
  return text.toLowerCase().includes(k);
}

export function keywordDensity(text: string, keyword: string): number {
  const k = normalizeKeyword(keyword);
  if (!k) return 0;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const re = new RegExp(`\\b${escapeRegExp(k)}\\b`, "gi");
  const matches = text.match(re);
  const count = matches?.length ?? 0;
  return count / words.length;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function firstPortionText(html: string, ratio = 0.1): string {
  const text = stripHtml(html);
  const n = Math.max(50, Math.floor(text.length * ratio));
  return text.slice(0, n);
}

export function extractHeadings(html: string): { level: number; text: string }[] {
  const out: { level: number; text: string }[] = [];
  const re = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const level = Number(m[1]);
    const text = stripHtml(m[2] ?? "");
    if (text) out.push({ level, text });
  }
  return out;
}

export function countInternalLinks(html: string, hostHint?: string): number {
  const re = /<a[^>]+href=["']([^"']+)["']/gi;
  let c = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const href = m[1] ?? "";
    if (href.startsWith("/") || (hostHint && href.includes(hostHint))) c += 1;
  }
  return c;
}

export function countExternalLinks(html: string, hostHint?: string): number {
  const re = /<a[^>]+href=["'](https?:\/\/[^"']+)["']/gi;
  let c = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const href = m[1] ?? "";
    if (hostHint && href.includes(hostHint)) continue;
    if (href.startsWith("http")) c += 1;
  }
  return c;
}

function readQuotedAttr(tag: string, name: string): string {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const d = new RegExp(`\\b${esc}\\s*=\\s*"([^"]*)"`, "i").exec(tag);
  if (d) return d[1] ?? "";
  const s = new RegExp(`\\b${esc}\\s*=\\s*'([^']*)'`, "i").exec(tag);
  if (s) return s[1] ?? "";
  return "";
}

export function extractImages(html: string): { src: string; alt: string; title: string }[] {
  const out: { src: string; alt: string; title: string }[] = [];
  const re = /<img([^>]+)>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1] ?? "";
    const src = readQuotedAttr(tag, "src") || /src=(\S+)/i.exec(tag)?.[1]?.replace(/^["']|["']$/g, "") || "";
    const alt = readQuotedAttr(tag, "alt");
    const title = readQuotedAttr(tag, "title");
    if (src) out.push({ src, alt, title });
  }
  return out;
}

export function hasTocBlock(html: string): boolean {
  return (
    /data-ps-toc\s*=\s*["']?true/i.test(html) ||
    /class=["'][^"']*ps-toc/i.test(html) ||
    /<nav[^>]*class=["'][^"']*ps-toc/i.test(html)
  );
}

export type FaqPair = { question: string; answer: string; imageUrl?: string };

/**
 * FAQ pairs from:
 * - `<div data-ps-faq-block data-ps-faq-image?="…">` — first `<p>` = question, rest = answer (TipTap editor)
 * - `<dl data-ps-faq>` — legacy dt/dd pairs
 */
export function extractFaqPairs(html: string): FaqPair[] {
  const pairs: FaqPair[] = [];

  const blockRe = /<div([^>]*data-ps-faq-block[^>]*)>([\s\S]*?)<\/div>/gi;
  let bm: RegExpExecArray | null;
  while ((bm = blockRe.exec(html)) !== null) {
    const open = bm[1] ?? "";
    const inner = bm[2] ?? "";
    const imageUrl = /data-ps-faq-image=["']([^"']*)["']/i.exec(open)?.[1]?.trim() || undefined;
    const pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    const parts: string[] = [];
    let pm: RegExpExecArray | null;
    while ((pm = pRe.exec(inner)) !== null) {
      parts.push(stripHtml(pm[1] ?? ""));
    }
    if (parts.length >= 2 && parts[0]) {
      const row: FaqPair = { question: parts[0], answer: parts.slice(1).join("\n\n") };
      if (imageUrl) row.imageUrl = imageUrl;
      pairs.push(row);
    }
  }

  const dlRe = /<dl[^>]*data-ps-faq[^>]*>([\s\S]*?)<\/dl>/gi;
  let dm: RegExpExecArray | null;
  while ((dm = dlRe.exec(html)) !== null) {
    const inner = dm[1] ?? "";
    const dtDd = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
    let m: RegExpExecArray | null;
    while ((m = dtDd.exec(inner)) !== null) {
      const question = stripHtml(m[1] ?? "");
      const answer = stripHtml(m[2] ?? "");
      if (question) pairs.push({ question, answer });
    }
  }
  if (pairs.length === 0) pairs.push(...extractHeadingFaqPairs(html));
  return pairs;
}

/**
 * Fallback FAQ pairs from plain headings: an H2/H3 whose text contains "FAQ" or
 * "Frequently asked", followed by deeper headings (questions) and their content
 * (answers), up to the next heading at the same or a higher level.
 */
export function extractHeadingFaqPairs(html: string): FaqPair[] {
  const headingRe = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const heads: { level: number; text: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headingRe.exec(html)) !== null) {
    heads.push({ level: Number(m[1]), text: stripHtml(m[2] ?? ""), start: m.index, end: m.index + m[0].length });
  }
  const faqIdx = heads.findIndex((h) => h.level <= 3 && /\bfaqs?\b|frequently asked/i.test(h.text));
  if (faqIdx === -1) return [];
  const faqLevel = heads[faqIdx]!.level;
  const out: FaqPair[] = [];
  for (let i = faqIdx + 1; i < heads.length; i++) {
    const h = heads[i]!;
    if (h.level <= faqLevel) break;
    const next = heads[i + 1];
    const answer = decodeBasicEntities(stripHtml(html.slice(h.end, next ? next.start : html.length))).trim();
    const question = decodeBasicEntities(h.text).trim();
    if (question && answer) out.push({ question, answer });
  }
  return out;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
