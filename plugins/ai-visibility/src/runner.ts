import { analyzeAnswer } from "./analyze";
import { buildBrandMatchers, missingEngineEnv, type VisibilitySettings } from "./config";
import { askEngine, NoAnswerError } from "./engines";
import type { EngineAnswer, EngineId, RunSummary, VisibilityStore } from "./types";

export type RunOptions = {
  trigger: "cron" | "manual";
  env?: Record<string, string | undefined>;
  /** Injected for tests; defaults to the real engine calls. */
  ask?: (engine: EngineId, prompt: string, country: string) => Promise<EngineAnswer>;
  /** YYYY-MM-DD in IST; defaults to today. */
  runDate?: string;
  concurrency?: number;
  log?: (msg: string, err?: unknown) => void;
};

export type RunResult =
  | { started: false; reason: string }
  | { started: true; runId: string; status: RunSummary["status"]; answerCount: number; errorCount: number; message: string | null };

/** Today's date in India (the daily run is keyed by IST calendar day). */
export function istDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

/** Engines that are switched on and have their API keys. */
export function activeEngines(settings: VisibilitySettings, env: Record<string, string | undefined> = process.env): EngineId[] {
  return settings.engines.filter((id) => missingEngineEnv(id, env).length === 0);
}

async function pool<T>(items: T[], size: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lanes = Array.from({ length: Math.max(1, Math.min(size, items.length)) }, async () => {
    while (next < items.length) {
      const item = items[next++]!;
      await worker(item);
    }
  });
  await Promise.all(lanes);
}

const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 1000);

/** Run every active prompt on every configured engine once and store the answers. */
export async function runVisibility(store: VisibilityStore, settings: VisibilitySettings, opts: RunOptions): Promise<RunResult> {
  const env = opts.env ?? process.env;
  const engines = activeEngines(settings, env);
  if (!engines.length) return { started: false, reason: "No engine is switched on with its API key set." };

  const prompts = (await store.listActivePrompts()).slice(0, settings.maxPromptsPerRun);
  if (!prompts.length) return { started: false, reason: "No active prompts. Add prompts in AI visibility settings." };

  const runId = await store.startRun(opts.trigger);
  if (!runId) return { started: false, reason: "A run is already in progress." };

  const ask = opts.ask ?? askEngine;
  const runDate = opts.runDate ?? istDate();
  const matchers = buildBrandMatchers(settings);
  const jobs = prompts.flatMap((p) => engines.map((engine) => ({ p, engine })));
  let answerCount = 0;
  let errorCount = 0;

  try {
    await pool(jobs, opts.concurrency ?? 4, async ({ p, engine }) => {
      const t0 = Date.now();
      let answer: EngineAnswer | null = null;
      let error: string | null = null;
      try {
        answer = await ask(engine, p.text, settings.country);
        if (!answer.text) throw new NoAnswerError("Empty answer");
      } catch (e) {
        answer = null;
        error = errText(e);
        if (!(e instanceof NoAnswerError)) opts.log?.(`[ai-visibility] ${engine} failed for "${p.text}"`, e);
      }
      const analysis = answer ? analyzeAnswer(answer, matchers, settings.brandDomain) : null;
      try {
        await store.saveAnswer({ runId, promptId: p.id, engine, runDate, answer, analysis, error, latencyMs: Date.now() - t0 });
        if (answer) answerCount++;
        else errorCount++;
      } catch (e) {
        errorCount++;
        opts.log?.(`[ai-visibility] could not save ${engine} answer`, e);
      }
    });
  } catch (e) {
    const message = errText(e);
    await store.finishRun(runId, { status: "error", answerCount, errorCount, message });
    return { started: true, runId, status: "error", answerCount, errorCount, message };
  }

  const status: RunSummary["status"] = answerCount === 0 ? "error" : errorCount > 0 ? "partial" : "ok";
  const message = errorCount ? `${errorCount} of ${jobs.length} calls had no answer or failed.` : null;
  await store.finishRun(runId, { status, answerCount, errorCount, message });
  return { started: true, runId, status, answerCount, errorCount, message };
}
