"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHR } from "@/lib/session";
import { parseQuestionnaireCsv, importFramework } from "@/lib/data/questionnaire";

const PATH = "/hr/questionnaire";

async function questionHasSubmittedAnswers(questionId: string) {
  return (await prisma.answerScale.count({ where: { questionId, assessment: { status: "SUBMITTED" } } })) > 0;
}

// ---- Competencies ----

export async function addCompetency(formData: FormData) {
  await requireHR();
  const org = await prisma.organization.findFirstOrThrow();
  const key = String(formData.get("key") ?? "").trim();
  const fullLabel = String(formData.get("fullLabel") ?? "").trim() || key;
  if (!key) throw new Error("A short key is required.");
  const max = await prisma.competency.aggregate({ where: { organizationId: org.id }, _max: { order: true } });
  await prisma.competency.create({
    data: { organizationId: org.id, key, fullLabel, order: (max._max.order ?? -1) + 1 },
  });
  revalidatePath(PATH);
}

export async function updateCompetency(competencyId: string, formData: FormData) {
  await requireHR();
  const key = String(formData.get("key") ?? "").trim();
  const fullLabel = String(formData.get("fullLabel") ?? "").trim() || key;
  if (!key) throw new Error("A short key is required.");
  await prisma.competency.update({ where: { id: competencyId }, data: { key, fullLabel } });
  revalidatePath(PATH);
}

export async function deleteCompetency(competencyId: string) {
  await requireHR();
  const questions = await prisma.question.findMany({ where: { competencyId }, select: { id: true } });
  for (const q of questions) {
    if (await questionHasSubmittedAnswers(q.id)) {
      throw new Error("Cannot delete: a question in this competency already has submitted answers this cycle.");
    }
  }
  await prisma.$transaction([
    prisma.answerScale.deleteMany({ where: { question: { competencyId } } }),
    prisma.question.deleteMany({ where: { competencyId } }),
    prisma.competency.delete({ where: { id: competencyId } }),
  ]);
  revalidatePath(PATH);
}

export async function moveCompetency(competencyId: string, direction: "up" | "down") {
  await requireHR();
  const org = await prisma.organization.findFirstOrThrow();
  const all = await prisma.competency.findMany({ where: { organizationId: org.id }, orderBy: { order: "asc" } });
  const i = all.findIndex((c) => c.id === competencyId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  const a = all[i];
  const b = all[j];
  // Temp sentinel avoids tripping the (organizationId, order)… (no unique on
  // competency order, but keep the pattern uniform with questions).
  await prisma.$transaction(async (tx) => {
    await tx.competency.update({ where: { id: a.id }, data: { order: -1000000 } });
    await tx.competency.update({ where: { id: b.id }, data: { order: a.order } });
    await tx.competency.update({ where: { id: a.id }, data: { order: b.order } });
  });
  revalidatePath(PATH);
}

// ---- Questions ----

export async function addQuestion(competencyId: string, formData: FormData) {
  await requireHR();
  const selfText = String(formData.get("selfText") ?? "").trim();
  const otherText = String(formData.get("otherText") ?? "").trim();
  if (!selfText || !otherText) throw new Error("Both the self and other phrasings are required.");
  const max = await prisma.question.aggregate({ where: { competencyId }, _max: { order: true } });
  await prisma.question.create({
    data: { competencyId, order: (max._max.order ?? -1) + 1, selfText, otherText },
  });
  revalidatePath(PATH);
}

export async function updateQuestion(questionId: string, formData: FormData) {
  await requireHR();
  const selfText = String(formData.get("selfText") ?? "").trim();
  const otherText = String(formData.get("otherText") ?? "").trim();
  if (!selfText || !otherText) throw new Error("Both the self and other phrasings are required.");
  await prisma.question.update({ where: { id: questionId }, data: { selfText, otherText } });
  revalidatePath(PATH);
}

export async function deleteQuestion(questionId: string) {
  await requireHR();
  if (await questionHasSubmittedAnswers(questionId)) {
    throw new Error("Cannot delete: this question already has submitted answers this cycle.");
  }
  await prisma.$transaction([
    prisma.answerScale.deleteMany({ where: { questionId } }),
    prisma.question.delete({ where: { id: questionId } }),
  ]);
  revalidatePath(PATH);
}

export async function moveQuestion(questionId: string, direction: "up" | "down") {
  await requireHR();
  const q = await prisma.question.findUniqueOrThrow({ where: { id: questionId } });
  const siblings = await prisma.question.findMany({ where: { competencyId: q.competencyId }, orderBy: { order: "asc" } });
  const i = siblings.findIndex((s) => s.id === questionId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= siblings.length) return;
  const a = siblings[i];
  const b = siblings[j];
  // Temp sentinel avoids the (competencyId, order) unique constraint colliding
  // mid-swap.
  await prisma.$transaction(async (tx) => {
    await tx.question.update({ where: { id: a.id }, data: { order: -1000000 } });
    await tx.question.update({ where: { id: b.id }, data: { order: a.order } });
    await tx.question.update({ where: { id: a.id }, data: { order: b.order } });
  });
  revalidatePath(PATH);
}

// ---- Open prompts ----

export async function updateOpenPrompt(promptId: string, formData: FormData) {
  await requireHR();
  const selfPrompt = String(formData.get("selfPrompt") ?? "").trim();
  const otherTemplate = String(formData.get("otherTemplate") ?? "").trim();
  if (!selfPrompt) throw new Error("The prompt text is required.");
  await prisma.openQuestionPrompt.update({
    where: { id: promptId },
    data: { selfPrompt, otherPromptTemplate: otherTemplate || null },
  });
  revalidatePath(PATH);
}

// ---- CSV import ----

export type ImportState = { error: string | null; message: string | null };

export async function importQuestionnaireCsv(_prev: ImportState, formData: FormData): Promise<ImportState> {
  await requireHR();
  const file = formData.get("file");
  const replaceAll = formData.get("replaceAll") === "on";
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file to upload.", message: null };
  }
  const text = await file.text();
  const parsed = parseQuestionnaireCsv(text);
  if (!parsed.ok) return { error: parsed.error, message: null };

  try {
    const result = await importFramework(parsed.rows, replaceAll);
    revalidatePath(PATH);
    return {
      error: null,
      message: `Imported ${result.questions} question(s) across ${result.competencies} competenc${result.competencies === 1 ? "y" : "ies"}${replaceAll ? " (framework replaced)" : ""}.`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Import failed.", message: null };
  }
}
