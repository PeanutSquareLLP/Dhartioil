import type { BrandMatcher } from "./config";
import type { AnswerAnalysis, BrandHit, CitationHit, EngineAnswer } from "./types";

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** First index of any pattern as a whole word (letters/digits around it don't count), or -1. */
export function firstIndex(text: string, patterns: string[]): number {
  let best = -1;
  for (const p of patterns) {
    const pat = p.trim();
    if (pat.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(pat)}(?![\\p{L}\\p{N}])`, "iu");
    const m = re.exec(text);
    if (m && (best === -1 || m.index < best)) best = m.index;
  }
  return best;
}

const GENERIC = new Set([
  "features", "feature", "pricing", "price", "cost", "key", "why", "how", "what", "conclusion", "summary", "overview",
  "tip", "tips", "step", "steps", "benefits", "pros", "cons", "note", "example", "recommendation", "recommendations",
  "best for", "verdict", "final thoughts", "faq", "faqs", "comparison", "considerations", "option", "options",
  "inventory", "integration", "integrations", "support", "ease of use", "scalability", "customization", "reporting",
]);

/** Brand-like names from list items ("1. **Name** – ...") and short headings. */
export function discoverBrands(text: string): { name: string; index: number }[] {
  const out: { name: string; index: number }[] = [];
  const res = [/^[ \t]*(?:\d+[.)]|[-*•])[ \t]*\*\*([^*\n]{2,60})\*\*/gm, /^#{2,4}[ \t]*(?:\d+[.)][ \t]*)?([^\n#]{2,60})$/gm];
  for (const re of res) {
    for (const m of text.matchAll(re)) {
      const raw = (m[1] ?? "").split(/\s[-–—:]\s|:|\(/)[0]!.replace(/[*_`]/g, "").trim();
      const name = raw.replace(/[.,;]+$/, "").trim();
      const words = name.split(/\s+/).filter(Boolean);
      if (name.length < 2 || words.length > 5) continue;
      if (GENERIC.has(name.toLowerCase())) continue;
      if (!/^[A-Z0-9]/.test(name)) continue;
      out.push({ name, index: m.index ?? 0 });
    }
  }
  return out;
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

export function isOurDomain(domain: string, ourDomain: string): boolean {
  const d = ourDomain.trim().toLowerCase();
  return !!d && !!domain && (domain === d || domain.endsWith(`.${d}`));
}

export function analyzeAnswer(answer: EngineAnswer, matchers: BrandMatcher[], ourDomain: string): AnswerAnalysis {
  const text = answer.text ?? "";
  const found: { name: string; isUs: boolean; known: boolean; index: number }[] = [];

  for (const m of matchers) {
    const idx = firstIndex(text, m.patterns);
    if (idx >= 0) found.push({ name: m.name, isUs: m.isUs, known: true, index: idx });
  }

  const knownPatterns = matchers.flatMap((m) => m.patterns);
  const seen = new Set(found.map((f) => f.name.toLowerCase()));
  for (const d of discoverBrands(text)) {
    const key = d.name.toLowerCase();
    if (seen.has(key)) continue;
    if (firstIndex(d.name, knownPatterns) >= 0) continue; // "Zoho CRM Plus" is already Zoho
    seen.add(key);
    found.push({ name: d.name, isUs: false, known: false, index: d.index });
    if (found.filter((f) => !f.known).length >= 10) break;
  }

  found.sort((a, b) => a.index - b.index);
  const brands: BrandHit[] = found.map((f, i) => ({ name: f.name, rank: i + 1, isUs: f.isUs, known: f.known }));
  const us = brands.find((b) => b.isUs);

  const seenUrl = new Set<string>();
  const citations: CitationHit[] = [];
  for (const url of answer.citations) {
    const u = url.trim();
    if (!u || seenUrl.has(u)) continue;
    seenUrl.add(u);
    const domain = domainOf(u);
    if (!domain) continue;
    citations.push({ url: u, domain, isOurs: isOurDomain(domain, ourDomain) });
  }

  return {
    brands,
    mentioned: !!us,
    ourRank: us ? us.rank : null,
    citations,
    ourCited: citations.some((c) => c.isOurs),
  };
}
