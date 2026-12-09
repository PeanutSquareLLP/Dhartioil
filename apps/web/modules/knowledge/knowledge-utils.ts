/** Shared helpers for knowledge article content metadata. */

export type KnowledgeHeading = {
  id: string;
  text: string;
  level: number;
};

export function calculateReadingTime(html: string | null | undefined): string {
  const words = (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

export function extractHeadings(html: string | null | undefined): KnowledgeHeading[] {
  if (!html) return [];
  const headings: KnowledgeHeading[] = [];
  const regex = /<h([2-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(html)) !== null) {
    const level = Number.parseInt(match[1] ?? "2", 10);
    const rawText = (match[2] ?? "")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&#8211;/g, "–")
      .replace(/&#8217;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&nbsp;/g, " ")
      .trim();
    if (rawText && !rawText.toLowerCase().includes("table of contents")) {
      const id =
        "heading-" +
        idx +
        "-" +
        rawText
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
      headings.push({ id, text: rawText, level });
      idx += 1;
    }
  }
  return headings;
}

/**
 * Strip Rank Math TOC and normalize media to local `/uploads/...` paths.
 * Migration is responsible for ensuring those files exist on disk + MediaAsset.
 */
export function sanitizeKnowledgeHtml(html: string | null | undefined): string {
  if (!html) return "";
  let cleaned = html
    .replace(/Dealers-Opportunities\.png/g, "CRM-Opportunity-Management.png")
    .replace(
      /https?:\/\/(?:www\.)?peanutsquare\.com\/wp-content\/uploads\/2024\/08\//gi,
      "/uploads/2024/11/",
    )
    .replace(
      /https?:\/\/(?:sas\.|www\.)?peanutsquare\.com\/wp-content\/uploads\//gi,
      "/uploads/",
    );

  cleaned = cleaned.replace(
    /<div[^>]*class="[^"]*wp-block-rank-math-toc-block[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
    "",
  );

  cleaned = cleaned
    .replace(/<h[1-6]>\s*<\/h[1-6]>/gi, "")
    .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "");

  return cleaned;
}
