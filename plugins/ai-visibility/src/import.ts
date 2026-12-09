import { analyzeAnswer, domainOf, isOurDomain } from "./analyze";
import { buildBrandMatchers, type VisibilitySettings } from "./config";
import { istDate } from "./runner";
import { ENGINE_IDS, type AnswerAnalysis, type BrandHit, type EngineId, type PromptInput, type VisibilityStore } from "./types";

/**
 * Answers collected outside the API runner, e.g. by asking ChatGPT, Gemini and Claude
 * in a logged-in browser. Either send the full answer `text` (analysed here) or the
 * already-found `brands` (from the in-browser capture helper); citations are optional.
 */
export type ImportedAnswer = {
  /** Prompt text exactly as saved in settings (matched case-insensitively). */
  prompt: string;
  engine: EngineId;
  /** YYYY-MM-DD (IST). Defaults to today. */
  runDate?: string;
  text?: string;
  excerpt?: string;
  brands?: { name: string; rank: number; known?: boolean }[];
  citations?: (string | { url: string })[];
};

export type ImportResult = {
  started: boolean;
  runId: string | null;
  saved: number;
  skipped: { prompt: string; engine: string; reason: string }[];
  message: string;
};

const MAX_ROWS = 600;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Rebuild the analysis from brand names so "is it us?" always follows current settings, not the client. */
function analysisFromBrands(row: ImportedAnswer, settings: VisibilitySettings, citations: string[]): AnswerAnalysis {
  const matchers = buildBrandMatchers(settings);
  const usPatterns = matchers.find((m) => m.isUs)?.patterns.map((p) => p.toLowerCase()) ?? [];
  const knownNames = new Set(matchers.map((m) => m.name.toLowerCase()));
  const brands: BrandHit[] = [...(row.brands ?? [])]
    .filter((b) => b && typeof b.name === "string" && b.name.trim())
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 40)
    .map((b, i) => {
      const name = b.name.trim().slice(0, 80);
      const isUs = usPatterns.includes(name.toLowerCase());
      return { name: isUs ? settings.brandName : name, rank: i + 1, isUs, known: isUs || knownNames.has(name.toLowerCase()) };
    });
  const seen = new Set<string>();
  const hits = citations
    .map((u) => u.trim())
    .filter((u) => u && !seen.has(u) && seen.add(u))
    .map((url) => ({ url, domain: domainOf(url) }))
    .filter((c) => c.domain)
    .map((c) => ({ ...c, isOurs: isOurDomain(c.domain, settings.brandDomain) }));
  const us = brands.find((b) => b.isUs);
  return { brands, mentioned: !!us, ourRank: us ? us.rank : null, citations: hits, ourCited: hits.some((c) => c.isOurs) };
}

/**
 * Store browser-collected answers as one run, through the same store the API runner uses,
 * so the dashboard, prompt ranking, competitors and fix list treat them like any other run.
 */
export async function importAnswers(
  store: VisibilityStore,
  settings: VisibilitySettings,
  rows: ImportedAnswer[],
): Promise<ImportResult> {
  const prompts = await store.listActivePrompts();
  const byText = new Map<string, PromptInput>(prompts.map((p) => [p.text.trim().toLowerCase(), p]));
  const skipped: ImportResult["skipped"] = [];
  const matchers = buildBrandMatchers(settings);
  const today = istDate();

  const valid = rows.slice(0, MAX_ROWS).flatMap((row) => {
    const prompt = byText.get(String(row?.prompt ?? "").trim().toLowerCase());
    const engine = ENGINE_IDS.includes(row?.engine) ? row.engine : null;
    const reason = !prompt ? "prompt not in the active list" : !engine ? "unknown engine" : !row.text?.trim() && !row.brands ? "no text or brands" : null;
    if (reason || !prompt || !engine) {
      skipped.push({ prompt: String(row?.prompt ?? "").slice(0, 120), engine: String(row?.engine ?? ""), reason: reason ?? "invalid" });
      return [];
    }
    const runDate = row.runDate && DATE_RE.test(row.runDate) ? row.runDate : today;
    return [{ row, prompt, engine, runDate }];
  });

  if (!valid.length) return { started: false, runId: null, saved: 0, skipped, message: "Nothing to import." };

  const runId = await store.startRun("manual");
  if (!runId) return { started: false, runId: null, saved: 0, skipped, message: "A run is already in progress. Try again when it finishes." };

  let saved = 0;
  let errors = 0;
  for (const { row, prompt, engine, runDate } of valid) {
    const citations = (row.citations ?? []).map((c) => (typeof c === "string" ? c : String(c?.url ?? ""))).slice(0, 50);
    const text = (row.text ?? row.excerpt ?? "").slice(0, 60_000);
    const analysis = row.text?.trim()
      ? analyzeAnswer({ text: row.text, citations }, matchers, settings.brandDomain)
      : analysisFromBrands(row, settings, citations);
    try {
      await store.saveAnswer({ runId, promptId: prompt.id, engine, runDate, answer: { text: text || "(captured in browser)", citations }, analysis, error: null, latencyMs: 0 });
      saved++;
    } catch {
      errors++;
      skipped.push({ prompt: prompt.text, engine, reason: "could not save" });
    }
  }

  const message = `Imported ${saved} browser answers${skipped.length ? `, skipped ${skipped.length}` : ""}.`;
  await store.finishRun(runId, { status: saved === 0 ? "error" : errors ? "partial" : "ok", answerCount: saved, errorCount: errors, message });
  return { started: true, runId, saved, skipped, message };
}
