import { prisma } from "@/lib/prisma";
import { getCompetencies } from "@/lib/data/cycle";
import { avg, averageProfiles } from "@/lib/domain/scoring";
import { isProfileComplete } from "@/lib/domain/access";

export type AssessorProfile = {
  values: number[]; // one average per competency, in Competency.order
  overall: number;
};

export type SubjectProfileBundle = {
  self: AssessorProfile | null;
  peer: (AssessorProfile & { reviewerCount: number }) | null;
  management: AssessorProfile | null;
  profile: number[] | null; // average of self/peer/management, per competency
  overall: number | null;
  isComplete: boolean;
};

function profileFromAnswers(
  answers: { value: number; question: { competencyId: string } }[],
  competencyIds: string[]
): number[] {
  return competencyIds.map((id) => {
    const values = answers.filter((a) => a.question.competencyId === id).map((a) => a.value);
    return values.length ? avg(values) : 0;
  });
}

export async function getSubjectProfileBundle(subjectId: string, cycleId: string): Promise<SubjectProfileBundle> {
  const competencies = await getCompetencies();
  const competencyIds = competencies.map((c) => c.id);

  const assessments = await prisma.assessment.findMany({
    where: { subjectId, cycleId, status: "SUBMITTED", type: { in: ["SELF", "PEER", "MANAGEMENT"] } },
    include: { scaleAnswers: { include: { question: true } } },
  });

  const selfRow = assessments.find((a) => a.type === "SELF");
  const peerRows = assessments.filter((a) => a.type === "PEER");
  const mgmtRow = assessments.find((a) => a.type === "MANAGEMENT");

  const self: AssessorProfile | null = selfRow
    ? { values: profileFromAnswers(selfRow.scaleAnswers, competencyIds), overall: 0 }
    : null;
  if (self) self.overall = avg(self.values);

  const peer: (AssessorProfile & { reviewerCount: number }) | null = peerRows.length
    ? {
        values: profileFromAnswers(peerRows.flatMap((r) => r.scaleAnswers), competencyIds),
        overall: 0,
        reviewerCount: peerRows.length,
      }
    : null;
  if (peer) peer.overall = avg(peer.values);

  const management: AssessorProfile | null = mgmtRow
    ? { values: profileFromAnswers(mgmtRow.scaleAnswers, competencyIds), overall: 0 }
    : null;
  if (management) management.overall = avg(management.values);

  const complete = isProfileComplete({
    hasSelf: !!self,
    peerCount: peer?.reviewerCount ?? 0,
    hasManagement: !!management,
  });

  const profile = complete
    ? averageProfiles([self!.values, peer!.values, management!.values])
    : null;

  return {
    self,
    peer,
    management,
    profile,
    overall: profile ? avg(profile) : null,
    isComplete: complete,
  };
}

export async function getProfileRelease(userId: string, cycleId: string) {
  return prisma.profileRelease.findUnique({ where: { userId_cycleId: { userId, cycleId } } });
}

export async function getStageOf(userId: string, cycleId: string): Promise<number> {
  const release = await getProfileRelease(userId, cycleId);
  return release?.stage ?? 0;
}

export async function getBenchmark(benchmarkKey: string | null): Promise<number[] | null> {
  if (!benchmarkKey) return null;
  const competencies = await getCompetencies();
  const rows = await prisma.benchmark.findMany({ where: { benchmarkKey } });
  if (!rows.length) return null;
  const byCompetency = new Map(rows.map((r) => [r.competencyId, r.value]));
  return competencies.map((c) => byCompetency.get(c.id) ?? 0);
}

export async function getHistory(userId: string): Promise<{ label: string; value: number }[]> {
  const snapshots = await prisma.cycleSnapshot.findMany({ where: { userId }, orderBy: { order: "asc" } });
  return snapshots.map((s) => ({ label: s.label, value: s.overallScore }));
}
