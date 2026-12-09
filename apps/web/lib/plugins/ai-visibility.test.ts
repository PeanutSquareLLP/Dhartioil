import { describe, expect, it } from "vitest";

import {
  analyzeAnswer,
  buildBrandMatchers,
  buildVisibilityReport,
  discoverBrands,
  istDate,
  parseGemini,
  parseOpenAi,
  parsePerplexity,
  parsePromptLine,
  parseSerpAiOverview,
  parseVisibilitySettings,
  resolveVisibilitySettings,
  runVisibility,
  NoAnswerError,
  type AnswerRow,
  type EngineId,
  type VisibilityStore,
} from "@peanutsquare/plugin-ai-visibility/server";

const settings = resolveVisibilitySettings(null);
const matchers = buildBrandMatchers(settings);
const ALL_KEYS = { OPENAI_API_KEY: "k", GEMINI_API_KEY: "k", PERPLEXITY_API_KEY: "k", ANTHROPIC_API_KEY: "k", SERPAPI_API_KEY: "k" };

describe("analyzeAnswer", () => {
  it("ranks brands by first appearance and finds us via aliases", () => {
    const text = "1. **Zoho CRM** – popular.\n2. **PeanutSquare** – built for tiles.\n3. **SAP Business One** – enterprise ERP.";
    const a = analyzeAnswer({ text, citations: ["https://www.g2.com/x", "https://sas.peanutsquare.com/a"] }, matchers, "peanutsquare.com");
    expect(a.brands.map((b) => b.name)).toEqual(["Zoho CRM", "Peanut Square SAS", "SAP Business One"]);
    expect(a.ourRank).toBe(2);
    expect(a.mentioned).toBe(true);
    expect(a.ourCited).toBe(true);
    expect(a.citations[0]).toEqual({ url: "https://www.g2.com/x", domain: "g2.com", isOurs: false });
  });

  it("does not match brand names inside other words", () => {
    const a = analyzeAnswer({ text: "Use Tallyho or Busybox tools.", citations: [] }, matchers, "peanutsquare.com");
    expect(a.brands).toEqual([]);
    expect(a.ourRank).toBeNull();
  });

  it("discovers unknown brands from list items but skips generic headings", () => {
    const found = discoverBrands("1. **CeramicPro ERP** – good\n2. **Features**: x\n## Pricing\n- **TileSoft** (India)");
    expect(found.map((f) => f.name)).toEqual(["CeramicPro ERP", "TileSoft"]);
  });

  it("dedupes citations and ignores invalid URLs", () => {
    const a = analyzeAnswer({ text: "x", citations: ["https://a.com/1", "https://a.com/1", "not a url"] }, matchers, "peanutsquare.com");
    expect(a.citations).toHaveLength(1);
  });
});

describe("engine parsers", () => {
  it("parses OpenAI Responses output text and url citations", () => {
    const r = parseOpenAi({
      output: [
        { type: "web_search_call" },
        { type: "message", content: [{ type: "output_text", text: "Hello", annotations: [{ type: "url_citation", url: "https://x.com" }] }] },
      ],
    });
    expect(r).toEqual({ text: "Hello", citations: ["https://x.com"] });
  });

  it("parses Gemini grounding and replaces redirect links with the domain", () => {
    const r = parseGemini({
      candidates: [
        {
          content: { parts: [{ text: "A" }, { text: "B" }] },
          groundingMetadata: { groundingChunks: [{ web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", title: "indiamart.com" } }] },
        },
      ],
    });
    expect(r).toEqual({ text: "AB", citations: ["https://indiamart.com/"] });
  });

  it("parses Perplexity citations, falling back to search_results", () => {
    expect(parsePerplexity({ choices: [{ message: { content: "T" } }], citations: ["https://a.com"] }).citations).toEqual(["https://a.com"]);
    expect(parsePerplexity({ choices: [{ message: { content: "T" } }], search_results: [{ url: "https://b.com" }] }).citations).toEqual(["https://b.com"]);
  });

  it("parses SerpApi AI Overview blocks and throws when none is shown", () => {
    const r = parseSerpAiOverview({
      ai_overview: {
        text_blocks: [
          { type: "paragraph", snippet: "Top picks:" },
          { type: "list", list: [{ title: "Zoho CRM", snippet: "popular" }] },
        ],
        references: [{ link: "https://g2.com" }],
      },
    });
    expect(r.text).toContain("**Zoho CRM** popular");
    expect(r.citations).toEqual(["https://g2.com"]);
    expect(() => parseSerpAiOverview({ organic_results: [] })).toThrow(NoAnswerError);
  });
});

describe("config", () => {
  it("parses prompt lines with and without a topic", () => {
    expect(parsePromptLine("Morbi: ERP for Morbi")).toEqual({ topic: "Morbi", text: "ERP for Morbi" });
    expect(parsePromptLine("best tile CRM")).toEqual({ topic: "General", text: "best tile CRM" });
    expect(parsePromptLine("   ")).toBeNull();
  });

  it("sanitises settings input", () => {
    const s = parseVisibilitySettings({ brandDomain: "https://SAS.PeanutSquare.com/x", maxPromptsPerRun: "999", engines: ["claude", "bogus"], country: "in" });
    expect(s).toEqual({ brandDomain: "sas.peanutsquare.com", maxPromptsPerRun: 200, engines: ["claude"], country: "IN" });
  });

  it("computes the IST date", () => {
    expect(istDate(new Date("2026-11-26T19:00:00Z"))).toBe("2026-11-27");
  });
});

function memoryStore(prompts = [{ id: "p1", text: "best tile CRM", topic: "Category" }]) {
  const saved: Parameters<VisibilityStore["saveAnswer"]>[0][] = [];
  const finished: unknown[] = [];
  let running = false;
  const store: VisibilityStore = {
    listActivePrompts: async () => prompts,
    startRun: async () => (running ? null : ((running = true), "run1")),
    saveAnswer: async (a) => void saved.push(a),
    finishRun: async (_id, r) => void finished.push(r),
  };
  return { store, saved, finished };
}

describe("runVisibility", () => {
  it("skips engines without keys and records failures per call", async () => {
    const { store, saved, finished } = memoryStore();
    const ask = async (engine: EngineId) => {
      if (engine === "gemini") throw new Error("quota");
      return { text: "**Peanut Square SAS** is #1", citations: [] };
    };
    const res = await runVisibility(store, settings, { trigger: "manual", env: { OPENAI_API_KEY: "k", GEMINI_API_KEY: "k" }, ask, runDate: "2026-11-27" });
    expect(res).toMatchObject({ started: true, status: "partial", answerCount: 1, errorCount: 1 });
    expect(saved.map((s) => s.engine).sort()).toEqual(["chatgpt", "gemini"]);
    expect(saved.find((s) => s.engine === "chatgpt")?.analysis?.ourRank).toBe(1);
    expect(saved.find((s) => s.engine === "gemini")?.error).toBe("quota");
    expect(finished).toHaveLength(1);
  });

  it("does not start without keys or prompts", async () => {
    expect(await runVisibility(memoryStore().store, settings, { trigger: "cron", env: {} })).toMatchObject({ started: false });
    expect(await runVisibility(memoryStore([]).store, settings, { trigger: "cron", env: ALL_KEYS })).toMatchObject({ started: false });
  });
});

const row = (over: Partial<AnswerRow>): AnswerRow => ({
  promptId: "p1",
  prompt: "best tile CRM",
  topic: "Category",
  engine: "chatgpt",
  runDate: "2026-11-27",
  status: "ok",
  error: null,
  mentioned: false,
  ourRank: null,
  ourCited: false,
  brands: [],
  citations: [],
  ...over,
});

describe("buildVisibilityReport", () => {
  it("computes visibility, competitor share and fixes", () => {
    const zoho = { name: "Zoho CRM", rank: 1, isUs: false, known: true };
    const us = { name: settings.brandName, rank: 2, isUs: true, known: true };
    const g2 = { url: "https://g2.com/a", domain: "g2.com", isOurs: false };
    const rows = [
      row({ engine: "chatgpt", brands: [zoho, us], mentioned: true, ourRank: 2, citations: [g2] }),
      row({ engine: "gemini", brands: [zoho], citations: [g2] }),
      row({ engine: "claude", status: "error", error: "x" }),
      row({ promptId: "p2", prompt: "ceramic ERP Morbi", topic: "Morbi", brands: [zoho] }),
    ];
    const r = buildVisibilityReport({ rows, prevRows: [], window: { start: "2026-11-27", end: "2026-11-27" }, settings, runs: [], env: ALL_KEYS });
    expect(r.totals.answers).toBe(3);
    expect(r.totals.visibility).toBeCloseTo(1 / 3);
    expect(r.prompts.find((p) => p.promptId === "p1")?.ranks).toEqual({ chatgpt: 2, gemini: null });
    expect(r.prompts.find((p) => p.promptId === "p1")?.leader).toBe("Zoho CRM");
    expect(r.competitors[0]).toMatchObject({ name: "Zoho CRM", mentions: 3, firstPlace: 3 });
    expect(r.domains[0]).toMatchObject({ domain: "g2.com", count: 2, prompts: 1 });
    const titles = r.fixes.map((f) => f.title);
    expect(titles.some((t) => t.startsWith("Not named in any answer for 1 of 2"))).toBe(true);
    expect(titles.some((t) => t.startsWith("Zoho CRM is ranked #1"))).toBe(true);
    expect(titles).toContain("Get listed or mentioned on the sources AI trusts");
    expect(r.fixes[0]?.severity).toBe("high");
  });

  it("asks for the first run when there is no data", () => {
    const r = buildVisibilityReport({ rows: [], prevRows: [], window: { start: "2026-11-01", end: "2026-11-27" }, settings, runs: [], env: {} });
    expect(r.fixes.map((f) => f.title)).toContain("Run the first check");
    expect(r.fixes.some((f) => f.area === "engine")).toBe(true);
  });
});
