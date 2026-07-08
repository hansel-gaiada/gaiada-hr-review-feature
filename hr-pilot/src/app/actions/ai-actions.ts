"use server";

import { revalidatePath } from "next/cache";
import { requireHR } from "@/lib/session";
import { generateAIAnalysis } from "@/lib/ai/generate";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/ai/crypto";
import { PROVIDER_META } from "@/lib/ai/config";
import type { AIProvider } from "@/generated/prisma/enums";

const VALID_PROVIDERS = Object.keys(PROVIDER_META) as AIProvider[];

export async function generateAIAnalysisAction(subjectId: string) {
  const hr = await requireHR();
  await generateAIAnalysis(subjectId, hr.id);
  await prisma.auditLog.create({ data: { action: "AI_ANALYSIS_GENERATED", actorId: hr.id, targetId: subjectId } });
  revalidatePath(`/hr/reports/${subjectId}`);
}

export type SaveAISettingsState = { error: string | null; saved: boolean };

export async function saveAISettings(_prev: SaveAISettingsState, formData: FormData): Promise<SaveAISettingsState> {
  const hr = await requireHR();
  const providerRaw = String(formData.get("provider") ?? "");
  const apiKey = String(formData.get("apiKey") ?? "");
  const model = String(formData.get("model") ?? "").trim();
  const baseUrl = String(formData.get("baseUrl") ?? "").trim();

  if (!VALID_PROVIDERS.includes(providerRaw as AIProvider)) {
    return { error: "Choose a provider.", saved: false };
  }
  const provider = providerRaw as AIProvider;
  const meta = PROVIDER_META[provider];

  const effectiveBaseUrl = baseUrl || meta.defaultBaseUrl || "";
  if (meta.needsBaseUrl && !effectiveBaseUrl) {
    return { error: `${meta.label} needs a base URL (its OpenAI-compatible endpoint).`, saved: false };
  }

  const existing = await prisma.systemSetting.findUnique({ where: { id: "singleton" } });
  // Keep the previously stored key only when re-saving the SAME provider with a
  // blank key field; switching providers with a blank key clears it.
  const keepPreviousKey = existing?.aiProvider === provider ? existing?.aiApiKeyEncrypted ?? null : null;
  const aiApiKeyEncrypted = apiKey ? encryptSecret(apiKey) : keepPreviousKey;

  if (!aiApiKeyEncrypted && !meta.keyOptional) {
    return { error: `${meta.label} requires an API key.`, saved: false };
  }

  await prisma.systemSetting.upsert({
    where: { id: "singleton" },
    update: { aiProvider: provider, aiApiKeyEncrypted, aiModel: model || null, aiBaseUrl: baseUrl || null },
    create: { id: "singleton", aiProvider: provider, aiApiKeyEncrypted, aiModel: model || null, aiBaseUrl: baseUrl || null },
  });
  await prisma.auditLog.create({ data: { action: "AI_SETTINGS_UPDATED", actorId: hr.id, metadata: { provider } } });

  return { error: null, saved: true };
}
