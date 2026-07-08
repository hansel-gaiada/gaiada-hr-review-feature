import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/ai/crypto";

export type ResolvedAIConfig = {
  provider: "ANTHROPIC" | "OPENAI" | "CUSTOM";
  apiKey: string;
  model: string;
  baseUrl?: string;
};

/**
 * HR's saved setting (via /hr/settings) takes precedence over env vars, so
 * the org isn't locked into whichever provider happened to be in .env at
 * deploy time.
 */
export async function resolveAIConfig(): Promise<ResolvedAIConfig | null> {
  const saved = await prisma.systemSetting.findUnique({ where: { id: "singleton" } });
  if (saved?.aiProvider && saved.aiApiKeyEncrypted) {
    return {
      provider: saved.aiProvider,
      apiKey: decryptSecret(saved.aiApiKeyEncrypted),
      model: saved.aiModel || defaultModelFor(saved.aiProvider),
      baseUrl: saved.aiBaseUrl ?? undefined,
    };
  }

  const provider = (process.env.AI_PROVIDER || "anthropic").toUpperCase();
  if (provider === "ANTHROPIC" && process.env.ANTHROPIC_API_KEY) {
    return { provider: "ANTHROPIC", apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL || defaultModelFor("ANTHROPIC") };
  }
  if (provider === "OPENAI" && process.env.OPENAI_API_KEY) {
    return { provider: "OPENAI", apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || defaultModelFor("OPENAI") };
  }
  if (provider === "CUSTOM" && process.env.OPENAI_API_KEY && process.env.AI_BASE_URL) {
    return { provider: "CUSTOM", apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || "gpt-5", baseUrl: process.env.AI_BASE_URL };
  }
  return null;
}

function defaultModelFor(provider: "ANTHROPIC" | "OPENAI" | "CUSTOM") {
  return provider === "ANTHROPIC" ? "claude-sonnet-5" : "gpt-5";
}
