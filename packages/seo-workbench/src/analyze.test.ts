import { describe, expect, test } from "bun:test";
import { analyzeRankMathStyle } from "./analyze";
import { scoreFocusKeywordBadge, scoreSecondaryKeywordBadge } from "./keyword-badges";
import { computeSeoScore } from "./scores";
import { extractFaqPairs } from "./text";

describe("analyzeRankMathStyle", () => {
  test("does not throw when focus keyword missing", () => {
    const { sections, sectionBadges } = analyzeRankMathStyle({
      title: "Hello World",
      slug: "hello-world",
      contentHtml: "<p>Short</p>",
      seo: {},
    });
    expect(sections.length).toBe(4);
    expect(sectionBadges.basic).toBeDefined();
  });

  test("treats images as having alt when mediaAltByUrl supplies library alt", () => {
    const { sections } = analyzeRankMathStyle({
      title: "T",
      slug: "t",
      contentHtml: '<p><img src="/uploads/2026/05/08/x.png" alt=""></p>',
      seo: {},
      mediaAltByUrl: { "/uploads/2026/05/08/x.png": "Product screenshot" },
    });
    const additional = sections.find((s) => s.id === "additional")?.items ?? [];
    const imgAlt = additional.find((i) => i.id === "img_alt");
    expect(imgAlt?.status).toBe("pass");
  });

  test("passes basic checks when keyword aligned", () => {
    const html =
      "<h2>Stop Missing Sales</h2><p>Stop missing sales opportunities in 2025. Stop missing sales is important.</p><ul><li>Stop missing sales</li></ul>";
    const { sections } = analyzeRankMathStyle({
      title: "Stop missing sales opportunities",
      slug: "stop-missing-sales-opportunities",
      excerpt: "Stop missing sales in 2025",
      contentHtml: html,
      seo: {
        title: "Stop missing sales opportunities — guide",
        description: "Learn stop missing sales strategies for 2025 growth.",
        focusKeyword: "stop missing sales",
      },
    });
    const basic = sections.find((s) => s.id === "basic")?.items ?? [];
    const fails = basic.filter((i) => i.status === "fail");
    expect(fails.length).toBeLessThan(basic.length);
  });
});

describe("extractFaqPairs", () => {
  test("reads editable FAQ block (two paragraphs)", () => {
    const html =
      '<div data-ps-faq-block><p>First question?</p><p>First answer.</p></div><p>Other</p>';
    const pairs = extractFaqPairs(html);
    expect(pairs.length).toBe(1);
    expect(pairs[0]?.question).toBe("First question?");
    expect(pairs[0]?.answer).toBe("First answer.");
  });

  test("reads FAQ block with optional image attribute", () => {
    const html =
      '<div data-ps-faq-block data-ps-faq-image="/uploads/2026/05/05/x.png"><p>Q?</p><p>A.</p></div>';
    const pairs = extractFaqPairs(html);
    expect(pairs[0]?.imageUrl).toBe("/uploads/2026/05/05/x.png");
  });
});

describe("computeSeoScore", () => {
  test("returns 0-100", () => {
    const s = computeSeoScore({
      title: "T",
      slug: "t",
      contentHtml: "<p>" + "word ".repeat(400) + "</p>",
      seo: { focusKeyword: "word", title: "word guide 2025", description: "x".repeat(120) },
    });
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(100);
  });
});

describe("keyword badge scores", () => {
  const baseInput = {
    title: "Stop missing sales opportunities",
    slug: "stop-missing-sales-opportunities",
    excerpt: "Stop missing sales in 2025",
    contentHtml:
      "<h2>Stop Missing Sales</h2><p>Stop missing sales opportunities in 2025. Stop missing sales is important.</p>",
    seo: {
      title: "Stop missing sales opportunities — guide",
      description: "Learn stop missing sales strategies for 2025 growth.",
      focusKeyword: "stop missing sales",
    },
  };

  test("scoreFocusKeywordBadge returns tier and counts", () => {
    const r = scoreFocusKeywordBadge(baseInput);
    expect(r.total).toBe(5);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(["good", "mixed", "poor"]).toContain(r.tier);
  });

  test("scoreFocusKeywordBadge is poor without focus keyword", () => {
    const r = scoreFocusKeywordBadge({ ...baseInput, seo: { ...baseInput.seo, focusKeyword: "" } });
    expect(r.tier).toBe("poor");
    expect(r.total).toBe(0);
  });

  test("scoreSecondaryKeywordBadge reflects slug and body coverage", () => {
    const r = scoreSecondaryKeywordBadge("opportunities", baseInput);
    expect(r.hits).toBeGreaterThanOrEqual(1);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(["good", "mixed", "poor"]).toContain(r.tier);
  });
});
