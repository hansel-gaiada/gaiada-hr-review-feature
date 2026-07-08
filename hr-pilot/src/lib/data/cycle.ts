import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const getActiveCycle = cache(async () => {
  const cycle = await prisma.assessmentCycle.findFirst({ where: { isActive: true }, orderBy: { order: "desc" } });
  if (!cycle) throw new Error("No active assessment cycle configured — run the seed script or create one.");
  return cycle;
});

export const getCompetencies = cache(async () => {
  return prisma.competency.findMany({ orderBy: { order: "asc" } });
});

export const getQuestions = cache(async () => {
  return prisma.question.findMany({ orderBy: { order: "asc" }, include: { competency: true } });
});

export const getAssessmentPrompts = cache(async () => {
  return prisma.openQuestionPrompt.findMany({ where: { kind: "ASSESSMENT" }, orderBy: { order: "asc" } });
});

export const getReflectionPrompts = cache(async () => {
  return prisma.openQuestionPrompt.findMany({ where: { kind: "REFLECTION" }, orderBy: { order: "asc" } });
});
