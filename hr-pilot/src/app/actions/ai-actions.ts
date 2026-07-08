"use server";

import { revalidatePath } from "next/cache";
import { requireHR } from "@/lib/session";
import { generateAIAnalysis } from "@/lib/ai/generate";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/ai/crypto";

export async function generateAIAnalysisAction(subjectId: string) {
  const hr = await requireHR();
  await generateAIAnalysis(subjectId, hr.id);
  await prisma.auditLog.create({ data: { action: "AI_ANALYSIS_GENERATED", actorId: hr.id, targetId: subjectId } });
  revalidatePath(`/hr/reports/${subjectId}`);
}

export type SaveAISettingsState = { error: string | null; saved: boolean };

export async function saveAISettings(_prev: SaveAISettingsState, formData: FormData): Promise<SaveAISettingsState> {
  const hr = await requireHR();
  const provider = String(formData.get("provider") ?? "");
  const apiKey = String(formData.get("apiKey") ?? "");
  const model = String(formData.get("model") ?? "").trim();
  const baseUrl = String(formData.get("baseUrl") ?? "").trim();

  if (!["ANTHROPIC", "OPENAI", "CUSTOM"].includes(provider)) {
    return { error: "Choose a provider.", saved: false };
  }
  if (provider === "CUSTOM" && !baseUrl) {
    return { error: "A custom provider needs a base URL (OpenAI-compatible endpoint).", saved: false };
  }

  const existing = await prisma.systemSetting.findUnique({ where: { id: "singleton" } });
  const aiApiKeyEncrypted = apiKey ? encryptSecret(apiKey) : existing?.aiApiKeyEncrypted;
  if (!aiApiKeyEncrypted) {
    return { error: "An API key is required.", saved: false };
  }

  await prisma.systemSetting.upsert({
    where: { id: "singleton" },
    update: { aiProvider: provider as never, aiApiKeyEncrypted, aiModel: model || null, aiBaseUrl: baseUrl || null },
    create: { id: "singleton", aiProvider: provider as never, aiApiKeyEncrypted, aiModel: model || null, aiBaseUrl: baseUrl || null },
  });

  return { error: null, saved: true };
}
