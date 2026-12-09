import Anthropic from "@anthropic-ai/sdk";

import { engineModel } from "./config";
import type { EngineAnswer, EngineId } from "./types";

/** Thrown when the engine answered but showed no AI answer (e.g. Google showed no AI Overview). */
export class NoAnswerError extends Error {}

const TIMEOUT_MS = 90_000;

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const s = (v: unknown): string => (typeof v === "string" ? v : "");

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<Json> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return readJson(res);
}

async function readJson(res: Response): Promise<Json> {
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  try {
    return obj(JSON.parse(text));
  } catch {
    throw new Error(`Invalid JSON response: ${text.slice(0, 200)}`);
  }
}

/* ---------------- response parsers (pure, unit-tested) ---------------- */

/** OpenAI Responses API with the web_search tool. */
export function parseOpenAi(data: Json): EngineAnswer {
  const texts: string[] = [];
  const citations: string[] = [];
  for (const item of arr(data.output)) {
    const it = obj(item);
    if (it.type !== "message") continue;
    for (const c of arr(it.content)) {
      const part = obj(c);
      if (part.type !== "output_text") continue;
      texts.push(s(part.text));
      for (const a of arr(part.annotations)) {
        const ann = obj(a);
        if (ann.type === "url_citation" && s(ann.url)) citations.push(s(ann.url));
      }
    }
  }
  return { text: texts.join("\n").trim(), citations };
}

/** Gemini generateContent with Google Search grounding. Grounding links are redirects, so prefer the domain title. */
export function parseGemini(data: Json): EngineAnswer {
  const cand = obj(arr(data.candidates)[0]);
  const text = arr(obj(cand.content).parts)
    .map((p) => s(obj(p).text))
    .join("")
    .trim();
  const citations = arr(obj(cand.groundingMetadata).groundingChunks)
    .map((ch) => {
      const web = obj(obj(ch).web);
      const uri = s(web.uri);
      const title = s(web.title).trim();
      const isRedirect = /vertexaisearch\.cloud\.google\.com/i.test(uri);
      if (isRedirect && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(title)) return `https://${title.toLowerCase()}/`;
      return uri;
    })
    .filter(Boolean);
  return { text, citations };
}

/** Perplexity chat completions (Sonar). */
export function parsePerplexity(data: Json): EngineAnswer {
  const msg = obj(obj(arr(data.choices)[0]).message);
  const fromCitations = arr(data.citations).map(s).filter(Boolean);
  const fromResults = arr(data.search_results)
    .map((r) => s(obj(r).url))
    .filter(Boolean);
  return { text: s(msg.content).trim(), citations: fromCitations.length ? fromCitations : fromResults };
}

/** SerpApi Google result (or google_ai_overview follow-up). Throws NoAnswerError when no AI Overview was shown. */
export function parseSerpAiOverview(data: Json): EngineAnswer {
  const ov = obj(data.ai_overview);
  const lines: string[] = [];
  const walk = (blocks: unknown[], depth: number): void => {
    for (const b of blocks) {
      const blk = obj(b);
      const title = s(blk.title);
      const snippet = s(blk.snippet);
      const prefix = depth > 0 ? "- " : blk.type === "heading" ? "## " : "";
      const line = [title ? `**${title}**` : "", snippet].filter(Boolean).join(" ");
      if (line) lines.push(prefix + line);
      walk(arr(blk.list), depth + 1);
    }
  };
  walk(arr(ov.text_blocks), 0);
  const text = lines.join("\n").trim();
  if (!text) throw new NoAnswerError("No AI Overview shown for this query");
  const citations = arr(ov.references)
    .map((r) => s(obj(r).link))
    .filter(Boolean);
  return { text, citations };
}

/* ---------------- engine calls ---------------- */

async function askChatGpt(prompt: string, country: string): Promise<EngineAnswer> {
  const data = await postJson(
    "https://api.openai.com/v1/responses",
    { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    {
      model: engineModel("chatgpt"),
      input: prompt,
      tools: [{ type: "web_search", user_location: { type: "approximate", country } }],
    },
  );
  return parseOpenAi(data);
}

async function askGemini(prompt: string): Promise<EngineAnswer> {
  const model = encodeURIComponent(engineModel("gemini"));
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    { contents: [{ role: "user", parts: [{ text: prompt }] }], tools: [{ google_search: {} }] },
  );
  return parseGemini(data);
}

async function askPerplexity(prompt: string, country: string): Promise<EngineAnswer> {
  const data = await postJson(
    "https://api.perplexity.ai/chat/completions",
    { Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}` },
    {
      model: engineModel("perplexity"),
      messages: [{ role: "user", content: prompt }],
      web_search_options: { user_location: { country } },
    },
  );
  return parsePerplexity(data);
}

async function askAiOverviews(prompt: string, country: string): Promise<EngineAnswer> {
  const key = process.env.SERPAPI_API_KEY ?? "";
  const gl = country.toLowerCase();
  const first = new URL("https://serpapi.com/search.json");
  first.search = new URLSearchParams({ engine: "google", q: prompt, gl, hl: "en", google_domain: gl === "in" ? "google.co.in" : "google.com", api_key: key }).toString();
  const data = await readJson(await fetch(first, { signal: AbortSignal.timeout(TIMEOUT_MS) }));
  const ov = obj(data.ai_overview);
  const token = s(ov.page_token);
  if (!arr(ov.text_blocks).length && token) {
    const next = new URL("https://serpapi.com/search.json");
    next.search = new URLSearchParams({ engine: "google_ai_overview", page_token: token, api_key: key }).toString();
    return parseSerpAiOverview(await readJson(await fetch(next, { signal: AbortSignal.timeout(TIMEOUT_MS) })));
  }
  return parseSerpAiOverview(data);
}

/** Claude with the server-side web search tool; resumes `pause_turn` a few times. */
async function askClaude(prompt: string, country: string): Promise<EngineAnswer> {
  const client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 });
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
  const texts: string[] = [];
  const citations: string[] = [];

  for (let turn = 0; turn < 3; turn++) {
    const res = await client.beta.messages.create({
      model: engineModel("claude"),
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3, user_location: { type: "approximate", country } }],
      messages,
    });
    if (res.stop_reason === "refusal") throw new Error("Claude declined to answer this prompt");

    for (const block of res.content) {
      const b = obj(block);
      if (b.type === "text") {
        texts.push(s(b.text));
        for (const c of arr(b.citations)) {
          const url = s(obj(c).url);
          if (url) citations.push(url);
        }
      } else if (b.type === "web_search_tool_result") {
        for (const r of arr(b.content)) {
          const url = s(obj(r).url);
          if (url) citations.push(url);
        }
      }
    }
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
  }
  return { text: texts.join("").trim(), citations };
}

export async function askEngine(engine: EngineId, prompt: string, country: string): Promise<EngineAnswer> {
  switch (engine) {
    case "chatgpt":
      return askChatGpt(prompt, country);
    case "gemini":
      return askGemini(prompt);
    case "perplexity":
      return askPerplexity(prompt, country);
    case "claude":
      return askClaude(prompt, country);
    case "ai_overviews":
      return askAiOverviews(prompt, country);
  }
}
