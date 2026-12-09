import type { PrismaClient } from "@repo/db";
import { decryptSetting, encryptSetting } from "@/lib/smm-crypto";

const PLAIN_KEYS = new Set([
  "brand_voice",
  "niche",
  "target_audience",
  "content_pillars_json",
  "competitor_handles_json",
  "competitors_json",
  "posting_schedule_json",
  "heygen_avatar_id",
  "meta_page_access_token",
  "meta_ig_user_id",
  "business_name",
  "website_url",
  "business_type",
  "services",
  "competitors",
  "geo_focus",
  "city_region",
  "usp",
  "target_keywords",
  "blog_autopilot_enabled",
  "blog_autopilot_interval_days",
  "blog_autopilot_interval_hours",
  "blog_autopilot_categories",
  "blog_autopilot_last_run",
  "blog_autopilot_start_at",
  "blog_autopilot_stop_at",
  "blog_autopilot_frequency",
  "llm_default_provider",
  "llm_default_model",
  "llm_base_url_override",
]);

export async function smmGetSetting(prisma: PrismaClient, key: string): Promise<string | null> {
  const row = await prisma.smmSetting.findUnique({ where: { key } });
  if (!row) return null;
  if (PLAIN_KEYS.has(key)) return row.value;
  const dec = decryptSetting(row.value);
  return dec ?? row.value;
}

export async function smmUpsertSetting(prisma: PrismaClient, key: string, plain: string): Promise<void> {
  const stored = PLAIN_KEYS.has(key) ? plain : encryptSetting(plain) ?? plain;
  await prisma.smmSetting.upsert({
    where: { key },
    create: { key, value: stored },
    update: { value: stored },
  });
}

export async function smmLoadLlmEnv(prisma: PrismaClient): Promise<void> {
  const provider = await smmGetSetting(prisma, "llm_default_provider");
  const model = await smmGetSetting(prisma, "llm_default_model");
  const baseUrl = await smmGetSetting(prisma, "llm_base_url_override");
  const apiKey = await smmGetSetting(prisma, "llm_api_key");

  if (provider?.trim()) {
    process.env.LLM_DEFAULT_PROVIDER = provider.trim();
  }
  if (model?.trim()) {
    process.env.LLM_DEFAULT_MODEL = model.trim();
  }

  if (provider?.trim()) {
    const p = provider.trim().toLowerCase();
    if (apiKey?.trim()) {
      const trimmedKey = apiKey.trim();
      if (p === "openai" || p === "custom_openai_compatible") {
        process.env.OPENAI_API_KEY = trimmedKey;
        process.env.LLM_CUSTOM_API_KEY = trimmedKey;
      } else if (p === "anthropic") {
        process.env.ANTHROPIC_API_KEY = trimmedKey;
      } else if (p === "openrouter") {
        process.env.OPENROUTER_API_KEY = trimmedKey;
      } else if (p === "moonshot") {
        process.env.MOONSHOT_API_KEY = trimmedKey;
      } else if (p === "zhipu") {
        process.env.ZHIPU_API_KEY = trimmedKey;
      } else if (p === "xai") {
        process.env.XAI_API_KEY = trimmedKey;
      } else if (p === "gemini") {
        process.env.GEMINI_API_KEY = trimmedKey;
      }
    }

    if (baseUrl?.trim()) {
      const trimmedUrl = baseUrl.trim();
      if (p === "openai" || p === "custom_openai_compatible") {
        process.env.OPENAI_BASE_URL = trimmedUrl;
        process.env.LLM_CUSTOM_BASE_URL = trimmedUrl;
      } else if (p === "openrouter") {
        process.env.OPENROUTER_BASE_URL = trimmedUrl;
      } else if (p === "moonshot") {
        process.env.MOONSHOT_BASE_URL = trimmedUrl;
      } else if (p === "zhipu") {
        process.env.ZHIPU_BASE_URL = trimmedUrl;
      } else if (p === "xai") {
        process.env.XAI_BASE_URL = trimmedUrl;
      } else if (p === "gemini") {
        process.env.GEMINI_BASE_URL = trimmedUrl;
      }
    }
  }
}

