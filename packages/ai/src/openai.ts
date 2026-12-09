import { completeChat, resolveEffectiveLlmConfig, type RunnerLlmOverrides } from "./llm-client";

type SeoPayload = { title?: string; description?: string; ogImage?: string };

function getKey(): string | undefined {
  return process.env.OPENAI_API_KEY?.trim();
}

async function chatJson<T>(system: string, user: string, runnerOverrides?: RunnerLlmOverrides | null): Promise<T | null> {
  const cfg = resolveEffectiveLlmConfig(runnerOverrides ?? null);
  if (!cfg) return null;
  const text = await completeChat({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.4,
    jsonMode: cfg.provider !== "anthropic",
    config: cfg,
  });
  if (!text) return null;
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]) as T;
  } catch {
    return null;
  }
}

export async function generateDraftWithOpenAI(
  input: { title: string; body: string; excerpt?: string },
  runnerOverrides?: RunnerLlmOverrides | null,
): Promise<string | null> {
  const system =
    "You output ONLY valid HTML fragments for a blog article body (no <html> wrapper). Use <h2>, <h3>, <p>, <ul><li>. No markdown.";
  const user = `Title: ${input.title}\nExcerpt hint: ${input.excerpt ?? ""}\nSeed text:\n${input.body}\n\nWrite 3–6 sections with headings.`;
  const cfg = resolveEffectiveLlmConfig(runnerOverrides ?? null);
  if (!cfg) return null;
  const html = await completeChat({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.5,
    config: cfg,
  });
  return html?.replace(/^```html\s*/i, "").replace(/```$/i, "").trim() ?? null;
}

export async function suggestSeoWithOpenAI(
  contentHtml: string,
  current?: SeoPayload | null,
  runnerOverrides?: RunnerLlmOverrides | null,
): Promise<SeoPayload | null> {
  if (process.env.LLM_MOCK_MODE === "true") {
    return {
      title: current?.title || "Mock Optimized SEO Title",
      description: current?.description || "Mock Optimized SEO Description",
      ogImage: current?.ogImage || "",
    };
  }
  const plain = contentHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 8000);
  const system =
    'Return JSON only: {"title":"string max 60 chars","description":"string max 160 chars","ogImage":"optional absolute https url or empty string"}';
  const user = `Current SEO: ${JSON.stringify(current ?? {})}\n\nPage text sample:\n${plain}`;
  return chatJson<SeoPayload>(system, user, runnerOverrides ?? null);
}

/** Returns a suggested image URL (HTTPS). Uses OpenAI Images API when OPENAI_IMAGE_MODEL is set (separate from text LLM). */
export async function suggestFeaturedImageUrl(input: { title: string; excerpt?: string }): Promise<string | null> {
  if (process.env.LLM_MOCK_MODE === "true") {
    return `https://picsum.photos/seed/${encodeURIComponent(input.title).slice(0, 24)}/1200/630`;
  }
  const key = getKey();
  if (!key) return null;
  const useImage = process.env.OPENAI_IMAGE_MODEL?.trim();
  if (useImage) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: useImage,
        prompt: `Editorial blog hero image, no text, wide 16:9, topic: ${input.title}. ${input.excerpt ?? ""}`,
        n: 1,
        size: "1024x1024",
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { url?: string }[] };
    const url = data.data?.[0]?.url;
    return url?.startsWith("http") ? url : null;
  }
  const system = 'Return JSON only: {"imageUrl":"https://..."} — a plausible royalty-free style hero image URL (use picsum.photos with random seed if no real URL).';
  const user = `Post title: ${input.title}`;
  const parsed = await chatJson<{ imageUrl?: string }>(system, user, null);
  const u = parsed?.imageUrl?.trim();
  return u?.startsWith("http") ? u : `https://picsum.photos/seed/${encodeURIComponent(input.title).slice(0, 24)}/1200/630`;
}

export type FeaturedImageWithRefsInput = {
  title: string;
  excerpt?: string;
  referenceImageUrls?: string[];
  styleNotes?: string;
};

/** Text-model fallback suggests prompt; image generation still uses OpenAI Images when configured. */
export async function suggestFeaturedImageWithReferences(input: FeaturedImageWithRefsInput): Promise<string | null> {
  if (process.env.LLM_MOCK_MODE === "true") {
    return `https://picsum.photos/seed/${encodeURIComponent(input.title).slice(0, 24)}/1200/630`;
  }
  const key = getKey();
  if (!key) return null;
  const useImage = process.env.OPENAI_IMAGE_MODEL?.trim();
  const refNote =
    input.referenceImageUrls?.length && input.styleNotes
      ? ` Match brand references (colors, layout): ${input.styleNotes}.`
      : input.styleNotes
        ? ` ${input.styleNotes}`
        : "";
  if (useImage) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: useImage,
        prompt: `Editorial blog hero image, no text, wide 16:9, topic: ${input.title}. ${input.excerpt ?? ""}.${refNote}`,
        n: 1,
        size: "1024x1024",
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { url?: string }[] };
    const url = data.data?.[0]?.url;
    return url?.startsWith("http") ? url : null;
  }
  return suggestFeaturedImageUrl({ title: input.title, excerpt: input.excerpt });
}
