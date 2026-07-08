"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/session";
import { getActiveCycle } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getStageOf } from "@/lib/data/profile";
import { canRequestReflection } from "@/lib/domain/access";

export async function requestReflectionAction(reportUserId: string) {
  const manager = await requireStaff();
  const report = await prisma.user.findUniqueOrThrow({ where: { id: reportUserId } });
  if (report.managerId !== manager.id) {
    throw new Error("You can only request a reflection from your own direct reports.");
  }

  const cycle = await getActiveCycle();
  const [bundle, stage, existing] = await Promise.all([
    getSubjectProfileBundle(reportUserId, cycle.id),
    getStageOf(reportUserId, cycle.id),
    prisma.reflectionRequest.findUnique({ where: { userId_cycleId: { userId: reportUserId, cycleId: cycle.id } } }),
  ]);

  if (!canRequestReflection({ isDirectManager: true, isComplete: bundle.isComplete, stage, alreadyRequested: !!existing })) {
    throw new Error("A reflection can only be requested once a complete profile has reached the 'with management' stage.");
  }

  await prisma.reflectionRequest.create({
    data: { userId: reportUserId, cycleId: cycle.id, requestedById: manager.id },
  });

  revalidatePath("/dashboard");
}
