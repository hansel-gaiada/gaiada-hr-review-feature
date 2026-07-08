import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/ai/crypto";
import type { AIProvider } from "@/generated/prisma/enums";

export type ResolvedAIConfig = {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
};

// Non-Anthropic providers all speak the OpenAI chat-completions protocol, so
// they share one client path (see generate.ts) and differ only by base URL /
// default model. Anthropic uses its own SDK.
export const PROVIDER_META: Record<
  AIProvider,
  { label: string; defaultModel: string; defaultBaseUrl?: string; needsBaseUrl: boolean; keyOptional: boolean; openAiCompatible: boolean }
> = {
  ANTHROPIC: { label: "Anthropic (Claude)", defaultModel: "claude-sonnet-5", needsBaseUrl: false, keyOptional: false, openAiCompatible: false },
  OPENAI: { label: "OpenAI", defaultModel: "gpt-5", needsBaseUrl: false, keyOptional: false, openAiCompatible: true },
  DEEPSEEK: { label: "DeepSeek", defaultModel: "deepseek-chat", defaultBaseUrl: "https://api.deepseek.com", needsBaseUrl: false, keyOptional: false, openAiCompatible: true },
  LOCAL: { label: "Local (Ollama / LM Studio / vLLM)", defaultModel: "", defaultBaseUrl: "http://localhost:11434/v1", needsBaseUrl: true, keyOptional: true, openAiCompatible: true },
  CUSTOM: { label: "Custom (OpenAI-compatible)", defaultModel: "", needsBaseUrl: true, keyOptional: false, openAiCompatible: true },
};

function defaultModelFor(provider: AIProvider) {
  return PROVIDER_META[provider]?.defaultModel || "gpt-5";
}

function defaultBaseUrlFor(provider: AIProvider) {
  return PROVIDER_META[provider]?.defaultBaseUrl;
}

/**
 * HR's saved setting (via /hr/settings) takes precedence over env vars, so
 * the org isn't locked into whichever provider happened to be in .env at
 * deploy time. Returns null when nothing usable is configured (the AI tab
 * then shows a "not configured" state instead of erroring).
 */
export async function resolveAIConfig(): Promise<ResolvedAIConfig | null> {
  const saved = await prisma.systemSetting.findUnique({ where: { id: "singleton" } });
  if (saved?.aiProvider) {
    const meta = PROVIDER_META[saved.aiProvider];
    const apiKey = saved.aiApiKeyEncrypted ? decryptSecret(saved.aiApiKeyEncrypted) : "";
    const baseUrl = saved.aiBaseUrl || defaultBaseUrlFor(saved.aiProvider);
    // A saved config is usable if it has a key, or the provider allows an
    // empty key (local servers) as long as it has somewhere to reach.
    const usable = apiKey || (meta.keyOptional && baseUrl);
    if (usable) {
      return {
        provider: saved.aiProvider,
        apiKey,
        model: saved.aiModel || defaultModelFor(saved.aiProvider),
        baseUrl: baseUrl ?? undefined,
      };
    }
  }

  return resolveFromEnv();
}

function resolveFromEnv(): ResolvedAIConfig | null {
  const provider = (process.env.AI_PROVIDER || "anthropic").toUpperCase() as AIProvider;
  switch (provider) {
    case "ANTHROPIC":
      return process.env.ANTHROPIC_API_KEY
        ? { provider, apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL || defaultModelFor(provider) }
        : null;
    case "OPENAI":
      return process.env.OPENAI_API_KEY
        ? { provider, apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || defaultModelFor(provider) }
        : null;
    case "DEEPSEEK":
      return process.env.DEEPSEEK_API_KEY
        ? {
            provider,
            apiKey: process.env.DEEPSEEK_API_KEY,
            model: process.env.DEEPSEEK_MODEL || defaultModelFor(provider),
            baseUrl: process.env.AI_BASE_URL || defaultBaseUrlFor(provider),
          }
        : null;
    case "LOCAL": {
      const baseUrl = process.env.AI_BASE_URL || defaultBaseUrlFor(provider);
      // Local servers usually ignore the key; require only a base URL + model.
      return baseUrl && process.env.AI_MODEL
        ? { provider, apiKey: process.env.LOCAL_API_KEY || process.env.AI_API_KEY || "", model: process.env.AI_MODEL, baseUrl }
        : null;
    }
    case "CUSTOM":
      return process.env.AI_BASE_URL && (process.env.AI_API_KEY || process.env.OPENAI_API_KEY) && process.env.AI_MODEL
        ? {
            provider,
            apiKey: process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "",
            model: process.env.AI_MODEL,
            baseUrl: process.env.AI_BASE_URL,
          }
        : null;
    default:
      return null;
  }
}
