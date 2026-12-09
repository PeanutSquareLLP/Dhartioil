import { analyzeRankMathStyle, type AnalyzeInput } from "./analyze";
import { keywordInText, normalizeKeyword, slugContainsKeyword, stripHtml } from "./text";

export type KeywordBadgeTier = "good" | "mixed" | "poor";

const FOCUS_BASIC_IDS = new Set(["fk_title", "fk_desc", "fk_url", "fk_intro", "fk_body"]);

function statusPoints(status: "pass" | "warn" | "fail"): number {
  if (status === "pass") return 100;
  if (status === "warn") return 50;
  return 0;
}

/**
 * Tier + 0–100 score for the primary focus keyword, derived from Basic SEO checks
 * that directly reference the focus phrase.
 */
export function scoreFocusKeywordBadge(input: AnalyzeInput): {
  tier: KeywordBadgeTier;
  score: number;
  passed: number;
  total: number;
} {
  const focus = input.seo.focusKeyword?.trim() ?? "";
  if (!normalizeKeyword(focus)) {
    return { tier: "poor", score: 0, passed: 0, total: 0 };
  }

  const { sections } = analyzeRankMathStyle(input);
  const basic = sections.find((s) => s.id === "basic")?.items ?? [];
  const relevant = basic.filter((i) => FOCUS_BASIC_IDS.has(i.id));

  if (relevant.length === 0) {
    return { tier: "poor", score: 0, passed: 0, total: 0 };
  }

  let points = 0;
  for (const it of relevant) {
    points += statusPoints(it.status);
  }
  const score = Math.round(points / relevant.length);
  const passed = relevant.filter((i) => i.status === "pass").length;
  const tier: KeywordBadgeTier = score >= 75 ? "good" : score >= 40 ? "mixed" : "poor";
  return { tier, score, passed, total: relevant.length };
}

/**
 * Lightweight coverage for an additional keyword (title, meta, body, slug).
 */
export function scoreSecondaryKeywordBadge(keyword: string, input: AnalyzeInput): {
  tier: KeywordBadgeTier;
  score: number;
  hits: number;
  total: number;
} {
  const k = keyword.trim();
  if (!normalizeKeyword(k)) {
    return { tier: "poor", score: 0, hits: 0, total: 4 };
  }

  const metaTitle = input.seo.title?.trim() || input.title;
  const metaDesc = input.seo.description?.trim() || input.excerpt?.trim() || "";
  const plain = stripHtml(input.contentHtml);

  const checks = [
    keywordInText(metaTitle, k),
    Boolean(metaDesc && keywordInText(metaDesc, k)),
    keywordInText(plain, k),
    slugContainsKeyword(input.slug, k),
  ];
  const hits = checks.filter(Boolean).length;
  const total = 4;
  const score = Math.round((hits / total) * 100);
  const tier: KeywordBadgeTier = score >= 75 ? "good" : score >= 35 ? "mixed" : "poor";
  return { tier, score, hits, total };
}
