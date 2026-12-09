import { DEFAULT_PROMPTS, parsePromptLine, resolveVisibilitySettings } from "./config";
import { buildVisibilityReport, dayList } from "./report";
import { ENGINE_IDS, type AnswerRow, type BrandHit, type CitationHit, type VisibilityReport } from "./types";

/** Dev-only example data. Never used when NODE_ENV is production. */
export function isVisibilityFixtureMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.INSIGHTS_FIXTURE === "1" && env.NODE_ENV !== "production";
}

const RIVALS = ["Zoho CRM", "LeadSquared", "ERPNext", "Tally", "SAP Business One", "Salesforce", "Marg ERP"];
const SOURCES = ["indiamart.com", "g2.com", "capterra.in", "softwaresuggest.com", "reddit.com", "youtube.com", "techjockey.com", "zoho.com", "justdial.com"];

/** Small deterministic PRNG so screenshots don't change between reloads. */
function rng(seed: number): () => number {
  let x = seed || 1;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

export function visibilityFixture(window: { start: string; end: string }): VisibilityReport {
  const settings = resolveVisibilitySettings(null);
  const prompts = DEFAULT_PROMPTS.slice(0, 24).map((l, i) => ({ id: `p${i}`, ...parsePromptLine(l)! }));
  const days = dayList(window.start, window.end);
  const rand = rng(42);
  const rows: AnswerRow[] = [];

  days.forEach((runDate, di) => {
    const lift = di / Math.max(1, days.length - 1); // visibility improves over the period
    for (const p of prompts) {
      for (const engine of ENGINE_IDS) {
        if (engine === "ai_overviews" && rand() < 0.35) continue; // no overview shown
        const shuffled = [...RIVALS].sort(() => rand() - 0.5).slice(0, 3 + Math.floor(rand() * 3));
        const named = rand() < 0.15 + lift * 0.35 + (p.topic === "Morbi" ? 0.3 : 0);
        const names = named ? (() => {
          const at = Math.min(shuffled.length, Math.floor(rand() * (4 - lift * 3)));
          return [...shuffled.slice(0, at), settings.brandName, ...shuffled.slice(at)];
        })() : shuffled;
        const brands: BrandHit[] = names.map((name, i) => ({ name, rank: i + 1, isUs: name === settings.brandName, known: true }));
        const citations: CitationHit[] = SOURCES.filter(() => rand() < 0.3).map((d) => ({ url: `https://${d}/`, domain: d, isOurs: false }));
        const ourCited = named && rand() < 0.4;
        if (ourCited) citations.push({ url: "https://sas.peanutsquare.com/industries/ceramic-tiles-crm", domain: "sas.peanutsquare.com", isOurs: true });
        const us = brands.find((b) => b.isUs);
        rows.push({
          promptId: p.id,
          prompt: p.text,
          topic: p.topic,
          engine,
          runDate,
          status: "ok",
          error: null,
          mentioned: !!us,
          ourRank: us?.rank ?? null,
          ourCited,
          brands,
          citations,
        });
      }
    }
  });

  const runs = days
    .slice(-5)
    .reverse()
    .map((d, i) => ({
      id: `run${i}`,
      startedAt: `${d}T00:30:00.000Z`,
      finishedAt: `${d}T00:41:00.000Z`,
      status: i === 1 ? ("partial" as const) : ("ok" as const),
      trigger: "cron" as const,
      answerCount: prompts.length * 5 - (i === 1 ? 6 : 0),
      errorCount: i === 1 ? 6 : 0,
      message: i === 1 ? "6 of 120 calls had no answer or failed." : null,
    }));

  const env = { OPENAI_API_KEY: "x", GEMINI_API_KEY: "x", PERPLEXITY_API_KEY: "x", ANTHROPIC_API_KEY: "x", SERPAPI_API_KEY: "x" };
  return buildVisibilityReport({ rows, prevRows: rows.filter((r) => r.runDate < (days[7] ?? "")), window, settings, runs, env, fixture: true });
}
