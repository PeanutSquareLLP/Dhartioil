import { describe, expect, test } from "bun:test";
import {
  ensureGeoLocalityParagraph,
  htmlHasGeoLocalitySignal,
  scoreContentForAeo,
  scoreGeoHeuristic,
} from "./scores";

const fillerWords = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");

/** Canonical patterns blog runners should emit for TOC / FAQ / GEO checks */
function canonicalRunnerHtml(entity: string): string {
  const e = entity.toLowerCase();
  return `
<nav class="ps-toc" data-ps-toc="true"><h2>In this article</h2><ul>
<li><a href="#intro">Intro</a></li>
<li><a href="#details">Details</a></li>
<li><a href="#wrap">Wrap-up</a></li>
</ul></nav>
<h2 id="intro">Intro</h2>
<p>${entity} explains ideas for readers in any region. ${fillerWords}</p>
<h2 id="details">Details</h2>
<p>Our service area is worldwide online; ${fillerWords}</p>
<ul><li>One</li><li>Two</li></ul>
<h2 id="wrap">Wrap-up</h2>
<p>Thanks for reading; ${e} aims to help. ${fillerWords}</p>
<div data-ps-faq-block><p>What is this about?</p><p>It is a structured example for scoring.</p></div>
<div data-ps-faq-block><p>Who is it for?</p><p>Teams who publish long-form content.</p></div>
`.trim();
}

describe("scoreGeoHeuristic", () => {
  test("reaches at least 75 with locality token, entity in body, and 3+ headings", () => {
    const html = canonicalRunnerHtml("Acme Corp");
    const { score, hints } = scoreGeoHeuristic(html, { primaryEntity: "Acme Corp" });
    expect(score).toBeGreaterThanOrEqual(75);
    expect(hints).toEqual([]);
  });

  test("hints when entity missing from body", () => {
    const html = "<h2>a</h2><h2>b</h2><h2>c</h2><p>region only no brand name here</p>";
    const { score, hints } = scoreGeoHeuristic(html, { primaryEntity: "MissingBrand" });
    expect(hints.some((h) => h.includes("primary entity"))).toBe(true);
    expect(score).toBeLessThan(80);
  });

  test("ensureGeoLocalityParagraph adds locality when missing so GEO clears 80 with entity + headings", () => {
    const bare =
      '<h2 id="x">X</h2><h2 id="y">Y</h2><h2 id="z">Z</h2><p>Acme Corp delivers value worldwide online without local words.</p>';
    expect(htmlHasGeoLocalitySignal(bare)).toBe(false);
    const patched = ensureGeoLocalityParagraph(bare, "Acme Corp");
    expect(htmlHasGeoLocalitySignal(patched)).toBe(true);
    const { score, hints } = scoreGeoHeuristic(patched, { primaryEntity: "Acme Corp" });
    expect(score).toBeGreaterThanOrEqual(80);
    expect(hints).toEqual([]);
  });
});

describe("scoreContentForAeo", () => {
  test("TOC and two FAQ blocks lift score with headings and lists", () => {
    const html = canonicalRunnerHtml("Beta LLC");
    const { score, hints } = scoreContentForAeo(html, { focusKeyword: "word0" });
    expect(score).toBeGreaterThanOrEqual(80);
    expect(hints).not.toContain("Add a table of contents block for skim readers.");
    expect(hints).not.toContain("Add FAQ blocks for answer-engine optimization.");
  });
});
