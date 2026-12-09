import type { SeoDocument } from "./types";
import {
  countExternalLinks,
  countInternalLinks,
  extractFaqPairs,
  extractHeadings,
  extractImages,
  firstPortionText,
  hasTocBlock,
  keywordDensity,
  keywordInText,
  normalizeKeyword,
  slugContainsKeyword,
  stripHtml,
  wordCount,
} from "./text";

export type CheckStatus = "pass" | "warn" | "fail";

export type CheckItem = {
  id: string;
  label: string;
  status: CheckStatus;
};

export type CheckSection = {
  id: "basic" | "additional" | "titleReadability" | "contentReadability";
  title: string;
  items: CheckItem[];
};

export type AnalyzeInput = {
  title: string;
  slug: string;
  excerpt?: string;
  contentHtml: string;
  seo: SeoDocument;
  /** Site host without protocol, e.g. example.com — improves internal/external link detection */
  siteHost?: string;
  featuredImageUrl?: string | null;
  /**
   * When inline `<img>` has no `alt` but `src` matches a CMS media row, pass resolved alt here
   * (key = exact `src` URL) so SEO checks reflect the library.
   */
  mediaAltByUrl?: Record<string, string>;
};

function sectionBadge(items: CheckItem[]): "good" | "errors" | "mixed" {
  const fails = items.filter((i) => i.status === "fail").length;
  const warns = items.filter((i) => i.status === "warn").length;
  if (fails > 0) return "errors";
  if (warns > 0) return "mixed";
  return "good";
}

export function analyzeRankMathStyle(input: AnalyzeInput): {
  sections: CheckSection[];
  sectionBadges: Record<CheckSection["id"], "good" | "errors" | "mixed">;
} {
  const { title, slug, excerpt, contentHtml, seo, siteHost, featuredImageUrl, mediaAltByUrl } = input;
  const plain = stripHtml(contentHtml);
  const wc = wordCount(plain);
  const focus = seo.focusKeyword?.trim() ?? "";
  const fk = normalizeKeyword(focus);
  const metaTitle = seo.title?.trim() || title;
  const metaDesc = seo.description?.trim() || excerpt?.trim() || "";
  const og = seo.ogImage?.trim() || featuredImageUrl?.trim() || "";

  const basic: CheckItem[] = [];
  const additional: CheckItem[] = [];
  const titleRead: CheckItem[] = [];
  const contentRead: CheckItem[] = [];

  if (fk) {
    basic.push({
      id: "fk_title",
      label: "Focus keyword in the SEO title",
      status: keywordInText(metaTitle, focus) ? "pass" : "fail",
    });
    basic.push({
      id: "fk_desc",
      label: "Focus keyword used inside SEO meta description",
      status: metaDesc && keywordInText(metaDesc, focus) ? "pass" : "fail",
    });
    basic.push({
      id: "fk_url",
      label: "Focus keyword used in the URL",
      status: slugContainsKeyword(slug, focus) ? "pass" : "warn",
    });
    basic.push({
      id: "fk_intro",
      label: "Focus keyword appears in the first portion of the content",
      status: keywordInText(firstPortionText(contentHtml), focus) ? "pass" : "fail",
    });
    basic.push({
      id: "fk_body",
      label: "Focus keyword found in the content",
      status: keywordInText(plain, focus) ? "pass" : "fail",
    });
    const dens = keywordDensity(plain, focus);
    additional.push({
      id: "density",
      label: `Keyword density is ${(dens * 100).toFixed(2)}% (${focus} in body)`,
      status: dens >= 0.005 && dens <= 0.03 ? "pass" : dens > 0.03 ? "warn" : "warn",
    });
    const subs = extractHeadings(contentHtml).filter((h) => h.level >= 2);
    additional.push({
      id: "fk_sub",
      label: "Focus keyword found in subheading(s)",
      status: subs.some((h) => keywordInText(h.text, focus)) ? "pass" : "warn",
    });
  } else {
    basic.push({
      id: "fk_set",
      label: "Set a focus keyword to unlock Basic SEO checks",
      status: "warn",
    });
  }

  basic.push({
    id: "meta_len",
    label: "Meta description length is reasonable (120–160 chars ideal)",
    status: !metaDesc ? "fail" : metaDesc.length >= 100 && metaDesc.length <= 180 ? "pass" : "warn",
  });

  additional.push({
    id: "word_count",
    label: `Content is ${wc} words long`,
    status: wc >= 300 ? "pass" : wc >= 200 ? "warn" : "fail",
  });

  const libAlt = mediaAltByUrl ?? {};
  const imgs = extractImages(contentHtml).map((i) => ({
    ...i,
    alt: i.alt.trim() || (libAlt[i.src]?.trim() ?? ""),
  }));
  const imgsMissingAlt = imgs.filter((i) => !i.alt.trim()).length;
  additional.push({
    id: "img_alt",
    label: "Images have alt text",
    status: imgs.length === 0 ? "warn" : imgsMissingAlt === 0 ? "pass" : "fail",
  });

  if (fk && imgs.length) {
    additional.push({
      id: "fk_img_alt",
      label: "Focus keyword in at least one image alt",
      status: imgs.some((i) => keywordInText(i.alt, focus)) ? "pass" : "warn",
    });
  }

  const internal = countInternalLinks(contentHtml, siteHost);
  const external = countExternalLinks(contentHtml, siteHost);
  additional.push({
    id: "internal",
    label: "Internal links to other pages on your site",
    status: internal > 0 ? "pass" : "warn",
  });
  additional.push({
    id: "external",
    label: "Outbound links to external resources",
    status: external > 0 ? "pass" : "warn",
  });

  const hasNumber = /\d/.test(metaTitle);
  titleRead.push({
    id: "title_number",
    label: "SEO title uses a number",
    status: hasNumber ? "pass" : "warn",
  });
  titleRead.push({
    id: "title_start",
    label: "Focus keyword at the beginning of the SEO title",
    status: fk && metaTitle.toLowerCase().trimStart().startsWith(fk.slice(0, Math.min(fk.length, 12))) ? "pass" : fk ? "warn" : "warn",
  });
  titleRead.push({
    id: "title_len",
    label: "SEO title length (roughly 30–60 characters)",
    status: metaTitle.length >= 25 && metaTitle.length <= 70 ? "pass" : "warn",
  });

  const headings = extractHeadings(contentHtml);
  contentRead.push({
    id: "headings",
    label: "Content uses headings (H2/H3)",
    status: headings.some((h) => h.level >= 2) ? "pass" : "fail",
  });
  contentRead.push({
    id: "toc",
    label: "Table of contents block present",
    status: hasTocBlock(contentHtml) ? "pass" : "warn",
  });
  const faqs = extractFaqPairs(contentHtml);
  contentRead.push({
    id: "faq",
    label: "FAQ block(s) for AEO",
    status: faqs.length > 0 ? "pass" : "warn",
  });
  contentRead.push({
    id: "media",
    label: "Featured or OG image set",
    status: og ? "pass" : "fail",
  });

  const sections: CheckSection[] = [
    { id: "basic", title: "Basic SEO", items: basic },
    { id: "additional", title: "Additional", items: additional },
    { id: "titleReadability", title: "Title readability", items: titleRead },
    { id: "contentReadability", title: "Content readability", items: contentRead },
  ];

  const sectionBadges = {
    basic: sectionBadge(basic),
    additional: sectionBadge(additional),
    titleReadability: sectionBadge(titleRead),
    contentReadability: sectionBadge(contentRead),
  } as const;

  return { sections, sectionBadges };
}
