import { prisma } from "@/lib/prisma";
import { getActiveCycle } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getStageOf } from "@/lib/data/profile";
import { canRequestReflection, isProfileComplete } from "@/lib/domain/access";
import { stageLabel } from "@/lib/domain/constants";

export type StaffTask = {
  key: string;
  kind: string;
  title: string;
  meta: string;
  done: boolean;
  href: string | null; // null when it's a placeholder for a not-yet-created reflection task
};

export type TeamRow = {
  userId: string;
  name: string;
  roleTitle: string;
  managementDone: boolean;
  managementHref: string;
  canView: boolean;
  stageLabel: string;
  canAsk: boolean;
  asked: boolean;
  reflectionReceived: boolean;
};

export async function getStaffDashboardData(userId: string) {
  const cycle = await getActiveCycle();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { reports: true } });

  // Self assessment — implicit, always exists conceptually.
  const selfAssessment = await prisma.assessment.findUnique({
    where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "SELF", assessorId: userId, subjectId: userId } },
  });
  const tasks: StaffTask[] = [
    {
      key: "self",
      kind: "Self assessment",
      title: "Your self portrait",
      meta: "14 statements · about six minutes",
      done: selfAssessment?.status === "SUBMITTED",
      href: `/assessment/self/${userId}`,
    },
  ];

  // Peer review tasks — any PEER assessment where I'm the assessor this cycle.
  const peerTasks = await prisma.assessment.findMany({
    where: { cycleId: cycle.id, type: "PEER", assessorId: userId },
    include: { subject: true },
  });
  for (const t of peerTasks) {
    tasks.push({
      key: `peer:${t.subjectId}`,
      kind: "Peer review · anonymous",
      title: t.subject.name,
      meta: `${t.subject.roleTitle} · 14 statements`,
      done: t.status === "SUBMITTED",
      href: `/assessment/peer/${t.subjectId}`,
    });
  }

  // Requested reflection, if any and not yet fulfilled.
  const reflectionRequest = await prisma.reflectionRequest.findUnique({
    where: { userId_cycleId: { userId, cycleId: cycle.id } },
  });
  if (reflectionRequest) {
    const reflectionAssessment = await prisma.assessment.findUnique({
      where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "QUALITATIVE", assessorId: userId, subjectId: userId } },
    });
    tasks.push({
      key: "reflection",
      kind: "Reflection · requested by your manager",
      title: "A word on your year",
      meta: "2 open questions · about two minutes",
      done: reflectionAssessment?.status === "SUBMITTED",
      href: `/assessment/qualitative/${userId}`,
    });
  }

  // Team section, if this person manages anyone.
  let teamRows: TeamRow[] = [];
  if (me.reports.length) {
    teamRows = await Promise.all(
      me.reports.map(async (report) => {
        const mgmtAssessment = await prisma.assessment.findUnique({
          where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "MANAGEMENT", assessorId: userId, subjectId: report.id } },
        });
        const bundle = await getSubjectProfileBundle(report.id, cycle.id);
        const stage = await getStageOf(report.id, cycle.id);
        const alreadyRequested = !!(await prisma.reflectionRequest.findUnique({
          where: { userId_cycleId: { userId: report.id, cycleId: cycle.id } },
        }));
        const reflectionSubmitted = alreadyRequested
          ? (await prisma.assessment.findUnique({
              where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "QUALITATIVE", assessorId: report.id, subjectId: report.id } },
            }))?.status === "SUBMITTED"
          : false;
        return {
          userId: report.id,
          name: report.name,
          roleTitle: report.roleTitle,
          managementDone: mgmtAssessment?.status === "SUBMITTED",
          managementHref: `/assessment/management/${report.id}`,
          canView: bundle.isComplete && stage >= 1,
          stageLabel: stageLabel(stage),
          canAsk: canRequestReflection({ isDirectManager: true, isComplete: bundle.isComplete, stage, alreadyRequested }),
          asked: alreadyRequested && !reflectionSubmitted,
          reflectionReceived: reflectionSubmitted,
        };
      })
    );
  }

  const totalTasks = tasks.length + teamRows.length;
  const doneTasks = tasks.filter((t) => t.done).length + teamRows.filter((r) => r.managementDone).length;

  const myBundle = await getSubjectProfileBundle(userId, cycle.id);
  const myStage = await getStageOf(userId, cycle.id);

  return {
    me,
    isManager: me.reports.length > 0,
    tasks,
    teamRows,
    progressPct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
    progressLabel: `${doneTasks} of ${totalTasks} assessments complete`,
    resultsReleased: myBundle.isComplete && myStage >= 2,
    resultsSealed: !(myBundle.isComplete && myStage >= 2),
    // A team bundle export is only meaningful once at least one report is
    // viewable (released to management + complete).
    canExportTeam: teamRows.some((r) => r.canView),
  };
}

export async function getHRRosterData() {
  const cycle = await getActiveCycle();
  const staff = await prisma.user.findMany({ where: { systemRole: "STAFF" }, orderBy: { name: "asc" } });

  return Promise.all(
    staff.map(async (person) => {
      const bundle = await getSubjectProfileBundle(person.id, cycle.id);
      const stage = await getStageOf(person.id, cycle.id);
      const peerCount = bundle.peer?.reviewerCount ?? 0;
      return {
        userId: person.id,
        name: person.name,
        roleTitle: person.roleTitle,
        department: person.department,
        selfStatus: bundle.self ? "Complete" : "Awaiting",
        peerStatus: `${peerCount} submitted`,
        managementStatus: bundle.management ? "Complete" : "Awaiting",
        overall: bundle.isComplete ? bundle.overall!.toFixed(1) : "—",
        canOpen: bundle.isComplete,
        stageLabel: stageLabel(stage),
        stage,
      };
    })
  );
}

export function profileIsComplete(hasSelf: boolean, peerCount: number, hasManagement: boolean) {
  return isProfileComplete({ hasSelf, peerCount, hasManagement });
}

/** First still-open task for this user, other than the one they just finished — used for the "Next" prompt on the quiz done screen. */
export async function getNextPendingTask(userId: string, excludeHref: string) {
  const data = await getStaffDashboardData(userId);
  const openTask = data.tasks.find((t) => !t.done && t.href && t.href !== excludeHref);
  if (openTask) return { label: openTask.kind.split("·")[0].trim(), href: openTask.href! };

  const openTeam = data.teamRows.find((r) => !r.managementDone && r.managementHref !== excludeHref);
  if (openTeam) return { label: `Management assessment — ${openTeam.name}`, href: openTeam.managementHref };

  return null;
}
