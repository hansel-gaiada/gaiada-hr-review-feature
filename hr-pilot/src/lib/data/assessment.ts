import { prisma } from "@/lib/prisma";
import { getActiveCycle } from "@/lib/data/cycle";

export type AssessmentTypeParam = "self" | "peer" | "management" | "qualitative";

const TYPE_MAP: Record<AssessmentTypeParam, "SELF" | "PEER" | "MANAGEMENT" | "QUALITATIVE"> = {
  self: "SELF",
  peer: "PEER",
  management: "MANAGEMENT",
  qualitative: "QUALITATIVE",
};

export function toDbType(type: AssessmentTypeParam) {
  return TYPE_MAP[type];
}

/**
 * Resolves (and authorizes) the assessment a signed-in user is trying to
 * take. Returns null if the request isn't a legitimate task for this user —
 * callers should redirect/404 rather than trust the URL's type/target.
 */
export async function getAuthorizedAssessment(assessorId: string, type: AssessmentTypeParam, subjectId: string) {
  const cycle = await getActiveCycle();
  const dbType = toDbType(type);

  if (dbType === "SELF" && assessorId !== subjectId) return null;

  if (dbType === "MANAGEMENT") {
    const subject = await prisma.user.findUnique({ where: { id: subjectId } });
    if (!subject || subject.managerId !== assessorId) return null;
  }

  if (dbType === "QUALITATIVE") {
    if (assessorId !== subjectId) return null;
    const request = await prisma.reflectionRequest.findUnique({
      where: { userId_cycleId: { userId: subjectId, cycleId: cycle.id } },
    });
    if (!request) return null;
  }

  const existing = await prisma.assessment.findUnique({
    where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: dbType, assessorId, subjectId } },
    include: { scaleAnswers: true, openAnswers: true },
  });

  if (dbType === "PEER") {
    // Peer tasks must be pre-assigned (seeded/assigned by HR) — never
    // self-selected by visiting an arbitrary URL.
    return existing;
  }

  if (existing) return existing;

  const created = await prisma.assessment.create({
    data: { cycleId: cycle.id, type: dbType, assessorId, subjectId, status: "IN_PROGRESS" },
    include: { scaleAnswers: true, openAnswers: true },
  });
  return created;
}
