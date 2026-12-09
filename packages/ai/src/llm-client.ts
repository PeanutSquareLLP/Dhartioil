/**
 * Config-driven LLM routing (OpenAI-compatible, Anthropic, OpenRouter, Moonshot, Zhipu, xAI, Gemini).
 * Secrets come from env only; runner overrides provider/model/baseUrl (base URL allowlisted).
 */

export type LlmProviderId =
  | "openai"
  | "anthropic"
  | "openrouter"
  | "moonshot"
  | "zhipu"
  | "xai"
  | "gemini"
  | "custom_openai_compatible";

export type LlmChatRole = "system" | "user" | "assistant";

export type LlmChatMessage = { role: LlmChatRole; content: string };

export type RunnerLlmOverrides = {
  llmProvider?: LlmProviderId | null;
  llmModel?: string | null;
  llmBaseUrlOverride?: string | null;
};

export type EffectiveLlmConfig = {
  provider: LlmProviderId;
  model: string;
  baseUrl: string;
  apiKey: string;
};

const DEFAULT_OPENAI_BASE = "https://api.openai.com/v1";
const DEFAULT_ANTHROPIC_BASE = "https://api.anthropic.com";
const DEFAULT_OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const DEFAULT_MOONSHOT_BASE = "https://api.moonshot.cn/v1";
const DEFAULT_ZHIPU_BASE = "https://open.bigmodel.cn/api/paas/v4";
const DEFAULT_XAI_BASE = "https://api.x.ai/v1";
const DEFAULT_GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";

/** Hostnames allowed for `llmBaseUrlOverride` (SSRF mitigation). */
const ALLOWED_OVERRIDE_HOSTS = new Set([
  "api.openai.com",
  "api.anthropic.com",
  "openrouter.ai",
  "api.moonshot.cn",
  "open.bigmodel.cn",
  "api.x.ai",
  "generativelanguage.googleapis.com",
  "localhost",
  "127.0.0.1",
]);

function parseProvider(v: string | undefined): LlmProviderId {
  const s = (v ?? "openai").trim().toLowerCase();
  if (
    s === "openai" ||
    s === "anthropic" ||
    s === "openrouter" ||
    s === "moonshot" ||
    s === "zhipu" ||
    s === "xai" ||
    s === "gemini" ||
    s === "custom_openai_compatible"
  ) {
    return s;
  }
  return "openai";
}

function defaultBaseForProvider(p: LlmProviderId): string {
  switch (p) {
    case "openai":
    case "custom_openai_compatible":
      return validateLlmBaseUrlOverride(process.env.OPENAI_BASE_URL) || DEFAULT_OPENAI_BASE;
    case "anthropic":
      return DEFAULT_ANTHROPIC_BASE;
    case "openrouter":
      return validateLlmBaseUrlOverride(process.env.OPENROUTER_BASE_URL) || DEFAULT_OPENROUTER_BASE;
    case "moonshot":
      return validateLlmBaseUrlOverride(process.env.MOONSHOT_BASE_URL) || DEFAULT_MOONSHOT_BASE;
    case "zhipu":
      return validateLlmBaseUrlOverride(process.env.ZHIPU_BASE_URL) || DEFAULT_ZHIPU_BASE;
    case "xai":
      return validateLlmBaseUrlOverride(process.env.XAI_BASE_URL) || DEFAULT_XAI_BASE;
    case "gemini":
      return validateLlmBaseUrlOverride(process.env.GEMINI_BASE_URL) || DEFAULT_GEMINI_BASE;
    default:
      return DEFAULT_OPENAI_BASE;
  }
}

function apiKeyForProvider(p: LlmProviderId): string | undefined {
  switch (p) {
    case "openai":
    case "custom_openai_compatible":
      return process.env.OPENAI_API_KEY?.trim() || process.env.LLM_CUSTOM_API_KEY?.trim();
    case "anthropic":
      return process.env.ANTHROPIC_API_KEY?.trim();
    case "openrouter":
      return process.env.OPENROUTER_API_KEY?.trim();
    case "moonshot":
      return process.env.MOONSHOT_API_KEY?.trim();
    case "zhipu":
      return process.env.ZHIPU_API_KEY?.trim();
    case "xai":
      return process.env.XAI_API_KEY?.trim();
    case "gemini":
      return (
        process.env.GEMINI_API_KEY?.trim() ||
        process.env.GOOGLE_API_KEY?.trim() ||
        process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
      );
    default:
      return process.env.OPENAI_API_KEY?.trim();
  }
}

/** Validate override URL: https only (http allowed for localhost/127.0.0.1), hostname in allowlist. */
export function validateLlmBaseUrlOverride(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  if (!ALLOWED_OVERRIDE_HOSTS.has(host)) return null;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (u.protocol !== "https:" && !(isLocal && u.protocol === "http:")) return null;
  return u.toString().replace(/\/$/, "");
}

export function resolveEffectiveLlmConfig(overrides?: RunnerLlmOverrides | null): EffectiveLlmConfig | null {
  const provider = parseProvider(
    overrides?.llmProvider ?? process.env.LLM_DEFAULT_PROVIDER ?? undefined,
  );
  const modelFromOverride = (overrides?.llmModel ?? process.env.LLM_DEFAULT_MODEL ?? "").trim();
  const model =
    modelFromOverride ||
    (provider === "openai" || provider === "custom_openai_compatible"
      ? process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini"
      : provider === "anthropic"
        ? "claude-3-5-haiku-20241022"
        : provider === "gemini"
          ? process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash"
          : "gpt-4o-mini");

  const override = validateLlmBaseUrlOverride(overrides?.llmBaseUrlOverride ?? undefined);
  let baseUrl = override || defaultBaseForProvider(provider);
  if (provider === "anthropic") {
    baseUrl = DEFAULT_ANTHROPIC_BASE;
  }
  if (provider === "custom_openai_compatible") {
    const validatedCustom = validateLlmBaseUrlOverride(process.env.LLM_CUSTOM_BASE_URL);
    if (validatedCustom) {
      baseUrl = validatedCustom;
    }
  }

  const apiKey = apiKeyForProvider(provider);
  if (!apiKey) return null;

  return { provider, model, baseUrl: baseUrl.replace(/\/$/, ""), apiKey };
}

type MessageContentPart = { type?: string; text?: string };

type ChatCompletionResponse = {
  choices?: {
    finish_reason?: string;
    message?: { content?: string | null | MessageContentPart[] };
  }[];
  error?: { message?: string };
};

function messageContentToString(content: string | null | MessageContentPart[] | undefined): string | null {
  if (content == null) return null;
  if (typeof content === "string") {
    const t = content.trim();
    return t.length ? t : null;
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((p) => (p && typeof p.text === "string" ? p.text : ""))
      .join("\n")
      .trim();
    return joined.length ? joined : null;
  }
  return null;
}

/**
 * Prefixes the real API error message with a short human-readable status label.
 * The actual API message is always shown verbatim — the label is just context.
 * e.g. "[429 · Rate limit] You exceeded your current quota, please check your plan."
 */
function friendlyHttpError(status: number, apiMessage: string | undefined, statusText: string): string {
  // Always use the real API message; fall back to HTTP statusText only if there's nothing else.
  const realMessage = apiMessage?.trim() || statusText || "No error detail returned by the API.";

  // Short label describing what the status code means — prefix only, not a replacement.
  let label: string;
  switch (status) {
    case 400: label = "Bad request"; break;
    case 401: label = "Auth error — check your API key"; break;
    case 403: label = "Forbidden — key lacks permission for this model/endpoint"; break;
    case 429: {
      const isQuota = /quota|billing|exceeded|credit/i.test(realMessage);
      label = isQuota ? "Quota / billing limit exceeded" : "Rate limit hit";
      break;
    }
    case 500: label = "API internal server error"; break;
    case 502: label = "API bad gateway"; break;
    case 503: label = "API service unavailable"; break;
    case 504: label = "API gateway timeout"; break;
    default:  label = `HTTP ${status}`; break;
  }

  return `[${status} · ${label}] ${realMessage}`;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxAttempts = 3,
  initialDelayMs = 2000,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) {
        return res;
      }
      if (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) {
        if (attempt < maxAttempts) {
          const delay = initialDelayMs * Math.pow(2, attempt - 1);
          console.warn(
            `[fetchWithRetry] Transient HTTP error ${res.status} on attempt ${attempt}/${maxAttempts}. Retrying in ${delay}ms...`,
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        const delay = initialDelayMs * Math.pow(2, attempt - 1);
        console.warn(
          `[fetchWithRetry] Network error on attempt ${attempt}/${maxAttempts}: ${
            err instanceof Error ? err.message : String(err)
          }. Retrying in ${delay}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
    }
  }
  if (lastError) {
    throw lastError;
  }
  throw new Error("Fetch failed after maximum retries");
}

async function openAiCompatibleChat(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: LlmChatMessage[],
  temperature: number,
  jsonMode?: boolean,
  maxTokens?: number,
): Promise<string | null> {
  const url = `${baseUrl}/chat/completions`;
  const body: Record<string, unknown> = {
    model,
    temperature,
    messages,
  };
  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }
  if (maxTokens != null && maxTokens > 0) {
    body.max_tokens = maxTokens;
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  try {
    const u = new URL(baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`);
    if (u.hostname === "openrouter.ai" || u.hostname.endsWith(".openrouter.ai")) {
      const ref =
        process.env.OPENROUTER_HTTP_REFERER?.trim() ||
        process.env.NEXT_PUBLIC_APP_URL?.trim() ||
        process.env.VERCEL_URL?.trim();
      if (ref) {
        headers["HTTP-Referer"] = ref.startsWith("http") ? ref : `https://${ref}`;
      }
      headers["X-Title"] = process.env.OPENROUTER_APP_TITLE?.trim() || "ps-cms";
    }
  } catch {
    /* ignore bad baseUrl */
  }
  const res = await fetchWithRetry(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const rawData = (await res.json()) as unknown;
  // Gemini (and some other providers) return errors as a JSON array [{error:{...}}]
  // instead of a plain object {error:{...}}. Normalise before reading .error.
  const data = (Array.isArray(rawData) ? (rawData[0] ?? {}) : rawData) as ChatCompletionResponse;
  if (!res.ok) {
    const rawMsg = data.error?.message || res.statusText || "Unknown API Error";
    const friendlyMsg = friendlyHttpError(res.status, data.error?.message, res.statusText);
    console.error("[completeChat] openai-compatible", res.status, rawMsg, JSON.stringify(rawData).slice(0, 500));
    throw new Error(friendlyMsg);
  }
  const choice = data.choices?.[0];
  const text = messageContentToString(choice?.message?.content);
  if (!text && choice?.finish_reason) {
    console.warn("[completeChat] empty assistant content", { finish_reason: choice.finish_reason, model });
  }
  return text;
}

type AnthropicMessagesResponse = {
  content?: { type: string; text?: string }[];
  error?: { message?: string };
};

async function anthropicChat(
  apiKey: string,
  model: string,
  messages: LlmChatMessage[],
  temperature: number,
): Promise<string | null> {
  let system = "";
  const msgs: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of messages) {
    if (m.role === "system") {
      system = (system ? `${system}\n\n` : "") + m.content;
      continue;
    }
    if (m.role === "user" || m.role === "assistant") {
      msgs.push({ role: m.role, content: m.content });
    }
  }
  const res = await fetchWithRetry("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 8192,
      temperature,
      system: system || undefined,
      messages: msgs,
    }),
  });
  const data = (await res.json()) as AnthropicMessagesResponse;
  if (!res.ok) {
    const rawMsg = (data as { error?: { message?: string } }).error?.message || res.statusText || "Unknown API Error";
    const friendlyMsg = friendlyHttpError(res.status, rawMsg, res.statusText).replace("LLM provider", "Anthropic API");
    console.error("[completeChat] anthropic", res.status, rawMsg, JSON.stringify(data).slice(0, 400));
    throw new Error(friendlyMsg);
  }
  const parts = data.content ?? [];
  const text = parts
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text!)
    .join("\n")
    .trim();
  return text || null;
}

export type CompleteChatOptions = {
  messages: LlmChatMessage[];
  temperature: number;
  /** Hint for OpenAI-compatible models that support json_object */
  jsonMode?: boolean;
  /** Optional override; defaults to resolveEffectiveLlmConfig(null) */
  config?: EffectiveLlmConfig | null;
  runnerOverrides?: RunnerLlmOverrides | null;
  /** OpenAI-compatible `max_tokens` (large structured blog JSON needs headroom). */
  maxTokens?: number;
};

/**
 * Unified chat completion. Returns assistant text or null on failure / missing keys.
 */
export async function completeChat(options: CompleteChatOptions): Promise<string | null> {
  const cfg =
    options.config ??
    resolveEffectiveLlmConfig(options.runnerOverrides ?? null);
  if (!cfg) {
    const provider = parseProvider(
      options.runnerOverrides?.llmProvider ?? process.env.LLM_DEFAULT_PROVIDER ?? undefined,
    );
    throw new Error(`LLM configuration failed: API Key for provider "${provider}" is missing in .env.`);
  }

  if (cfg.provider === "anthropic") {
    return anthropicChat(cfg.apiKey, cfg.model, options.messages, options.temperature);
  }

  const base =
    cfg.provider === "openai" || cfg.provider === "custom_openai_compatible"
      ? cfg.baseUrl
      : cfg.baseUrl;
  return openAiCompatibleChat(
    base,
    cfg.apiKey,
    cfg.model,
    options.messages,
    options.temperature,
    options.jsonMode,
    options.maxTokens,
  );
}
