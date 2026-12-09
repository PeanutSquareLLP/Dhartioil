import { prisma, type Prisma } from "@repo/db";
import {
  activeEngines,
  buildVisibilityReport,
  importAnswers,
  parsePromptLine,
  parseVisibilitySettings,
  resolveVisibilitySettings,
  runVisibility,
  type AnswerRow,
  type BrandHit,
  type CitationHit,
  type EngineId,
  type ImportedAnswer,
  type ImportResult,
  type RunSummary,
  type VisibilityReport,
  type VisibilitySettings,
  type VisibilityStore,
} from "@peanutsquare/plugin-ai-visibility/server";

/**
 * Glue between the AI visibility plugin and this CMS.
 * Settings live in the key/value `smm_settings` table; prompts, runs and answers in the ai_* tables.
 */
const SETTINGS_KEY = "plugin.ai-visibility.settings";
/** A "running" run older than this is treated as crashed (process restart) and closed. */
const STALE_RUN_MS = 3 * 60 * 60 * 1000;

const logError = (msg: string, err?: unknown): void => {
  console.error(msg, err instanceof Error ? err.message : (err ?? ""));
};

export async function loadVisibilitySettings(): Promise<VisibilitySettings> {
  try {
    const row = await prisma.smmSetting.findUnique({ where: { key: SETTINGS_KEY } });
    const saved = row?.value ? parseVisibilitySettings(JSON.parse(row.value) as Record<string, unknown>) : null;
    return resolveVisibilitySettings(saved);
  } catch (e) {
    logError("[ai-visibility] could not read settings", e);
    return resolveVisibilitySettings(null);
  }
}

export async function saveVisibilitySettings(input: Record<string, unknown>): Promise<void> {
  const value = JSON.stringify(parseVisibilitySettings(input));
  await prisma.smmSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } });
}

/* ---------------- prompts ---------------- */

export type PromptListItem = { id: string; text: string; topic: string; active: boolean };

export async function listPrompts(): Promise<PromptListItem[]> {
  return prisma.aiPrompt.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, text: true, topic: true, active: true },
  });
}

/**
 * Replace the active prompt list with the given lines ("Topic: prompt").
 * Removed prompts are deactivated, not deleted, so their history stays in reports.
 */
export async function savePromptLines(raw: string): Promise<{ active: number }> {
  const lines = raw
    .split(/\r?\n/)
    .map(parsePromptLine)
    .filter((p): p is { topic: string; text: string } => !!p)
    .slice(0, 200);
  const seen = new Set<string>();
  const wanted = lines.filter((l) => {
    const k = l.text.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const existing = await prisma.aiPrompt.findMany({ select: { id: true, text: true } });
  const byText = new Map(existing.map((p) => [p.text.toLowerCase(), p.id]));

  await prisma.$transaction(async (tx) => {
    await tx.aiPrompt.updateMany({ data: { active: false } });
    for (const [i, l] of wanted.entries()) {
      const id = byText.get(l.text.toLowerCase());
      if (id) await tx.aiPrompt.update({ where: { id }, data: { active: true, topic: l.topic, sortOrder: i } });
      else await tx.aiPrompt.create({ data: { text: l.text, topic: l.topic, sortOrder: i, active: true } });
    }
  });
  return { active: wanted.length };
}

/* ---------------- store ---------------- */

const toJson = (v: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(v ?? [])) as Prisma.InputJsonValue;

async function closeStaleRuns(): Promise<void> {
  await prisma.aiRun.updateMany({
    where: { status: "running", startedAt: { lt: new Date(Date.now() - STALE_RUN_MS) } },
    data: { status: "error", finishedAt: new Date(), message: "Run did not finish (server restarted or timed out)." },
  });
}

async function hasRunningRun(): Promise<boolean> {
  await closeStaleRuns();
  return (await prisma.aiRun.count({ where: { status: "running" } })) > 0;
}

export function createVisibilityStore(): VisibilityStore {
  return {
    async listActivePrompts() {
      const rows = await listPrompts();
      return rows.map((r) => ({ id: r.id, text: r.text, topic: r.topic }));
    },
    async startRun(trigger) {
      if (await hasRunningRun()) return null;
      const run = await prisma.aiRun.create({ data: { trigger, status: "running" } });
      return run.id;
    },
    async saveAnswer(a) {
      const data = {
        runId: a.runId,
        status: a.answer ? "ok" : "error",
        answerText: a.answer?.text.slice(0, 60_000) ?? null,
        error: a.error,
        mentioned: a.analysis?.mentioned ?? false,
        ourRank: a.analysis?.ourRank ?? null,
        ourCited: a.analysis?.ourCited ?? false,
        brands: toJson(a.analysis?.brands),
        citations: toJson(a.analysis?.citations),
        latencyMs: a.latencyMs,
      };
      await prisma.aiAnswer.upsert({
        where: { promptId_engine_runDate: { promptId: a.promptId, engine: a.engine, runDate: a.runDate } },
        create: { ...data, promptId: a.promptId, engine: a.engine, runDate: a.runDate },
        update: data,
      });
    },
    async finishRun(runId, r) {
      await prisma.aiRun.update({ where: { id: runId }, data: { ...r, finishedAt: new Date() } });
    },
  };
}

export type KickOffCode = "started" | "no_engines" | "no_prompts" | "running";
export type KickOffResult = { started: boolean; code: KickOffCode; message: string };

/**
 * Start a run in the background (the Node process keeps running after the response).
 * A full run can take several minutes, longer than a proxy will hold an HTTP request open.
 */
export async function kickOffVisibilityRun(trigger: "cron" | "manual"): Promise<KickOffResult> {
  const settings = await loadVisibilitySettings();
  const engines = activeEngines(settings);
  if (!engines.length) return { started: false, code: "no_engines", message: "No engine is switched on with its API key set." };
  const prompts = await prisma.aiPrompt.count({ where: { active: true } });
  if (!prompts) return { started: false, code: "no_prompts", message: "No active prompts. Add prompts in AI visibility settings." };
  if (await hasRunningRun()) return { started: false, code: "running", message: "A run is already in progress." };

  void runVisibility(createVisibilityStore(), settings, { trigger, log: logError })
    .then((r) => {
      if (!r.started) logError(`[ai-visibility] run not started: ${r.reason}`);
    })
    .catch((e: unknown) => logError("[ai-visibility] run crashed", e));

  const calls = Math.min(prompts, settings.maxPromptsPerRun) * engines.length;
  return { started: true, code: "started", message: `Started: ${calls} checks on ${engines.length} engines. Results appear in a few minutes.` };
}

/** Save answers collected in a browser (ChatGPT/Gemini/Claude web apps) as one run. */
export async function importBrowserAnswers(rows: ImportedAnswer[]): Promise<ImportResult> {
  return importAnswers(createVisibilityStore(), await loadVisibilitySettings(), rows);
}

/* ---------------- report ---------------- */

const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function loadRows(start: string, end: string): Promise<AnswerRow[]> {
  const rows = await prisma.aiAnswer.findMany({
    where: { runDate: { gte: start, lte: end } },
    select: {
      promptId: true,
      engine: true,
      runDate: true,
      status: true,
      error: true,
      mentioned: true,
      ourRank: true,
      ourCited: true,
      brands: true,
      citations: true,
      prompt: { select: { text: true, topic: true } },
    },
    take: 50_000,
  });
  return rows.map((r) => ({
    promptId: r.promptId,
    prompt: r.prompt.text,
    topic: r.prompt.topic,
    engine: r.engine as EngineId,
    runDate: r.runDate,
    status: r.status === "ok" ? "ok" : "error",
    error: r.error,
    mentioned: r.mentioned,
    ourRank: r.ourRank,
    ourCited: r.ourCited,
    brands: asArray<BrandHit>(r.brands),
    citations: asArray<CitationHit>(r.citations),
  }));
}

async function loadRuns(): Promise<RunSummary[]> {
  const runs = await prisma.aiRun.findMany({ orderBy: { startedAt: "desc" }, take: 10 });
  return runs.map((r) => ({
    id: r.id,
    startedAt: r.startedAt.toISOString(),
    finishedAt: r.finishedAt?.toISOString() ?? null,
    status: (["running", "ok", "partial", "error"].includes(r.status) ? r.status : "error") as RunSummary["status"],
    trigger: r.trigger === "cron" ? "cron" : "manual",
    answerCount: r.answerCount,
    errorCount: r.errorCount,
    message: r.message,
  }));
}

export type VisibilityLoad = { status: "ok"; report: VisibilityReport } | { status: "error"; message: string };

export async function loadVisibilityReport(window: { start: string; end: string }): Promise<VisibilityLoad> {
  try {
    const len = Math.max(1, Math.round((Date.parse(window.end) - Date.parse(window.start)) / 86_400_000) + 1);
    const prevEnd = shiftDays(window.start, -1);
    const prevStart = shiftDays(prevEnd, -(len - 1));
    const [settings, rows, prevRows, runs] = await Promise.all([
      loadVisibilitySettings(),
      loadRows(window.start, window.end),
      loadRows(prevStart, prevEnd),
      loadRuns(),
    ]);
    return { status: "ok", report: buildVisibilityReport({ rows, prevRows, window, settings, runs }) };
  } catch (e) {
    logError("[ai-visibility] could not load report", e);
    const msg = e instanceof Error ? e.message : String(e);
    const hint = /ai_answers|ai_prompts|ai_runs|doesn't exist|does not exist/i.test(msg)
      ? "The AI visibility tables are missing. Run `bun run db:deploy` on the server."
      : "Could not load AI visibility data. Check the server log.";
    return { status: "error", message: hint };
  }
}
