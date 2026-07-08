"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHR } from "@/lib/session";
import { getActiveCycle } from "@/lib/data/cycle";
import { getStageOf } from "@/lib/data/profile";
import { STAGE, stageLabel } from "@/lib/domain/constants";

export async function advanceStageAction(subjectId: string) {
  const hr = await requireHR();
  const cycle = await getActiveCycle();
  const stage = await getStageOf(subjectId, cycle.id);
  if (stage >= STAGE.RELEASED) throw new Error("Already released — use reseal to pull it back first.");

  const nextStage = stage + 1;
  await prisma.profileRelease.upsert({
    where: { userId_cycleId: { userId: subjectId, cycleId: cycle.id } },
    update: { stage: nextStage, updatedById: hr.id },
    create: { userId: subjectId, cycleId: cycle.id, stage: nextStage, updatedById: hr.id },
  });
  await prisma.auditLog.create({
    data: { action: "RELEASE_STAGE_ADVANCED", actorId: hr.id, targetId: subjectId, metadata: { toStage: stageLabel(nextStage) } },
  });

  revalidatePath("/hr");
  revalidatePath(`/hr/reports/${subjectId}`);
}

export async function resealAction(subjectId: string) {
  const hr = await requireHR();
  const cycle = await getActiveCycle();

  await prisma.profileRelease.upsert({
    where: { userId_cycleId: { userId: subjectId, cycleId: cycle.id } },
    update: { stage: STAGE.SEALED, updatedById: hr.id },
    create: { userId: subjectId, cycleId: cycle.id, stage: STAGE.SEALED, updatedById: hr.id },
  });
  await prisma.auditLog.create({
    data: { action: "RELEASE_STAGE_RESEALED", actorId: hr.id, targetId: subjectId },
  });

  revalidatePath("/hr");
  revalidatePath(`/hr/reports/${subjectId}`);
}

export async function revealPeerIdentitiesAction(subjectId: string) {
  const hr = await requireHR();
  await prisma.auditLog.create({
    data: { action: "PEER_IDENTITIES_REVEALED", actorId: hr.id, targetId: subjectId },
  });
  redirect(`/hr/reports/${subjectId}?tab=extract&reveal=1`);
}
