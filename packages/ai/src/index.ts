import { z } from "zod";
import { scoreContentForAeo as scoreContentForAeoWorkbench } from "@repo/seo-workbench";
import { generateDraftWithOpenAI, suggestSeoWithOpenAI } from "./openai";
import type { RunnerLlmOverrides } from "./llm-client";

const draftSchema = z.object({
  title: z.string().min(1),
  excerpt: z.string().optional(),
  body: z.string().min(1),
});

export type DraftInput = z.infer<typeof draftSchema>;

export function validateDraftInput(input: unknown): DraftInput {
  return draftSchema.parse(input);
}

/** Placeholder draft when no LLM key is configured */
export function generateDraftStub(input: DraftInput): string {
  const parsed = draftSchema.parse(input);
  return `<p>${parsed.title}</p><p>${parsed.body}</p>`;
}

/** Uses configured LLM when keys present; otherwise stub. */
export async function generateDraftContent(
  input: DraftInput,
  runnerOverrides?: RunnerLlmOverrides | null,
): Promise<string> {
  if (process.env.LLM_MOCK_MODE === "true") {
    return generateDraftStub(input);
  }
  const parsed = draftSchema.parse(input);
  return (
    (await generateDraftWithOpenAI(
      {
        title: parsed.title,
        body: parsed.body,
        excerpt: parsed.excerpt,
      },
      runnerOverrides ?? null,
    )) ?? generateDraftStub(input)
  );
}

export const seoSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  ogImage: z.string().url().optional().or(z.literal("")),
});

export type SeoPayload = z.infer<typeof seoSchema>;

export function optimizeSeoStub(content: string, current?: SeoPayload | null): SeoPayload {
  const excerpt = content.replace(/<[^>]+>/g, " ").slice(0, 160).trim();
  return seoSchema.parse({
    title: current?.title,
    description: current?.description ?? excerpt,
    ogImage: current?.ogImage,
  });
}

/** Uses configured LLM when key present; merges with stub defaults. */
export async function optimizeSeoContent(
  content: string,
  current?: SeoPayload | null,
  runnerOverrides?: RunnerLlmOverrides | null,
): Promise<SeoPayload> {
  const stub = optimizeSeoStub(content, current);
  if (process.env.LLM_MOCK_MODE === "true") {
    return stub;
  }
  const ai = await suggestSeoWithOpenAI(content, current, runnerOverrides ?? null);
  if (!ai) return stub;
  return seoSchema.parse({ ...stub, ...ai });
}

export const aeoScoreSchema = z.object({
  score: z.number().min(0).max(100),
  hints: z.array(z.string()),
});

export type AeoScore = z.infer<typeof aeoScoreSchema>;

export function scoreContentForAeo(html: string): AeoScore {
  return aeoScoreSchema.parse(scoreContentForAeoWorkbench(html, {}));
}

export { suggestFeaturedImageUrl, suggestFeaturedImageWithReferences } from "./openai";
export type { FeaturedImageWithRefsInput } from "./openai";
export {
  completeChat,
  resolveEffectiveLlmConfig,
  validateLlmBaseUrlOverride,
  type EffectiveLlmConfig,
  type LlmChatMessage,
  type LlmProviderId,
  type RunnerLlmOverrides,
} from "./llm-client";
export { tavilySearch, type TavilySearchResult } from "./tavily";
