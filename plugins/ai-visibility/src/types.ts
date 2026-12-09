export const ENGINE_IDS = ["chatgpt", "gemini", "perplexity", "claude", "ai_overviews"] as const;
export type EngineId = (typeof ENGINE_IDS)[number];

/** Raw result of asking one engine one prompt. */
export type EngineAnswer = {
  text: string;
  /** Source URLs the engine cited or grounded on, in the order given. */
  citations: string[];
};

export type BrandHit = {
  name: string;
  /** 1-based order of first appearance among all brands found in the answer. */
  rank: number;
  isUs: boolean;
  /** True when the brand came from the competitor list (false = discovered in the answer). */
  known: boolean;
};

export type CitationHit = { url: string; domain: string; isOurs: boolean };

export type AnswerAnalysis = {
  brands: BrandHit[];
  mentioned: boolean;
  ourRank: number | null;
  citations: CitationHit[];
  ourCited: boolean;
};

/** One stored answer row, as the host hands it back for reports. */
export type AnswerRow = {
  promptId: string;
  prompt: string;
  topic: string;
  engine: EngineId;
  runDate: string;
  status: "ok" | "error";
  error: string | null;
  mentioned: boolean;
  ourRank: number | null;
  ourCited: boolean;
  brands: BrandHit[];
  citations: CitationHit[];
};

export type PromptInput = { id: string; text: string; topic: string };

export type RunSummary = {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  status: "running" | "ok" | "partial" | "error";
  trigger: "cron" | "manual";
  answerCount: number;
  errorCount: number;
  message: string | null;
};

export type EngineStatus = { id: EngineId; label: string; enabled: boolean; configured: boolean; missing: string[] };

export type FixItem = {
  severity: "high" | "medium" | "low";
  area: "prompt" | "competitor" | "source" | "engine" | "site";
  title: string;
  text: string;
  items?: string[];
};

export type PromptRankRow = {
  promptId: string;
  prompt: string;
  topic: string;
  /** Latest rank per engine in the window: number, null = missing, undefined = not run. */
  ranks: Partial<Record<EngineId, number | null>>;
  /** Share of answers in the window that named us (0..1). */
  visibility: number;
  /** Brand most often ranked #1 for this prompt. */
  leader: string | null;
};

export type VisibilityReport = {
  window: { start: string; end: string };
  brandName: string;
  engines: EngineStatus[];
  totals: {
    answers: number;
    visibility: number;
    prevVisibility: number;
    avgRank: number | null;
    firstPlace: number;
    citedShare: number;
    series: number[];
  };
  perEngine: { engine: EngineId; label: string; answers: number; visibility: number; avgRank: number | null; firstPlace: number }[];
  prompts: PromptRankRow[];
  competitors: { name: string; isUs: boolean; mentions: number; share: number; firstPlace: number; avgRank: number | null }[];
  domains: { domain: string; count: number; isOurs: boolean; prompts: number }[];
  fixes: FixItem[];
  lastRun: RunSummary | null;
  runs: RunSummary[];
  fixture: boolean;
};

/** Hooks the host app provides; keeps the plugin free of any DB/ORM code. */
export type VisibilityStore = {
  listActivePrompts(): Promise<PromptInput[]>;
  /** Returns null when another run started in the last few hours and is still running. */
  startRun(trigger: "cron" | "manual"): Promise<string | null>;
  saveAnswer(input: {
    runId: string;
    promptId: string;
    engine: EngineId;
    runDate: string;
    answer: EngineAnswer | null;
    analysis: AnswerAnalysis | null;
    error: string | null;
    latencyMs: number;
  }): Promise<void>;
  finishRun(runId: string, result: { status: RunSummary["status"]; answerCount: number; errorCount: number; message: string | null }): Promise<void>;
};
