"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import { getNextPendingTask } from "@/lib/data/dashboard";

async function assertOwnAssessment(assessmentId: string, userId: string) {
  const assessment = await prisma.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  if (assessment.assessorId !== userId) throw new Error("Not your assessment.");
  if (assessment.status === "SUBMITTED") throw new Error("This assessment is already sealed.");
  return assessment;
}

export async function saveScaleAnswer(assessmentId: string, questionId: string, value: number) {
  const user = await requireStaff();
  await assertOwnAssessment(assessmentId, user.id);
  if (value < 1 || value > 5) throw new Error("Invalid scale value.");

  await prisma.answerScale.upsert({
    where: { assessmentId_questionId: { assessmentId, questionId } },
    update: { value },
    create: { assessmentId, questionId, value },
  });
}

export async function saveOpenAnswer(assessmentId: string, promptId: string, text: string) {
  const user = await requireStaff();
  await assertOwnAssessment(assessmentId, user.id);

  await prisma.answerOpen.upsert({
    where: { assessmentId_promptId: { assessmentId, promptId } },
    update: { text },
    create: { assessmentId, promptId, text },
  });
}

export async function submitAssessment(assessmentId: string) {
  const user = await requireStaff();
  const assessment = await assertOwnAssessment(assessmentId, user.id);

  if (assessment.type !== "QUALITATIVE") {
    const questionCount = await prisma.question.count();
    const answered = await prisma.answerScale.count({ where: { assessmentId } });
    if (answered < questionCount) {
      throw new Error("A few statements are still unanswered — every axis of the chart needs a voice.");
    }
  }

  await prisma.assessment.update({
    where: { id: assessmentId },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  });

  if (assessment.type === "QUALITATIVE") {
    await prisma.reflectionRequest.update({
      where: { userId_cycleId: { userId: assessment.subjectId, cycleId: assessment.cycleId } },
      data: { fulfilledAt: new Date() },
    });
  }

  revalidatePath("/dashboard");

  const typeParam = { SELF: "self", PEER: "peer", MANAGEMENT: "management", QUALITATIVE: "qualitative" }[assessment.type];
  const nextTask = await getNextPendingTask(user.id, `/assessment/${typeParam}/${assessment.subjectId}`);
  return { nextTask };
}
