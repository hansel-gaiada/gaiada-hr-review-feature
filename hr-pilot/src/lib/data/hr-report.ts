import { prisma } from "@/lib/prisma";
import { getActiveCycle, getCompetencies, getAssessmentPrompts } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getStageOf, getBenchmark, getHistory } from "@/lib/data/profile";
import { anchorFor, stageLabel, nextStageAction } from "@/lib/domain/constants";
import { delta, fmt } from "@/lib/domain/scoring";

export type AssessorChip = { key: string; label: string; assessmentId: string };

export async function getReportRoster() {
  const { getHRRosterData } = await import("@/lib/data/dashboard");
  return getHRRosterData();
}

async function getAssessorChips(subjectId: string, cycleId: string, revealPeers: boolean): Promise<AssessorChip[]> {
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const chips: AssessorChip[] = [];

  const self = await prisma.assessment.findFirst({ where: { subjectId, cycleId, type: "SELF", status: "SUBMITTED" } });
  if (self) chips.push({ key: "self", label: `Self · ${subject.firstName}`, assessmentId: self.id });

  const peers = await prisma.assessment.findMany({
    where: { subjectId, cycleId, type: "PEER", status: "SUBMITTED" },
    include: { assessor: true },
    orderBy: { id: "asc" },
  });
  peers.forEach((p, i) => {
    const letter = String.fromCharCode(65 + i);
    chips.push({ key: `peer:${p.id}`, label: revealPeers ? p.assessor.name : `Peer ${letter}`, assessmentId: p.id });
  });

  const mgmt = await prisma.assessment.findFirst({ where: { subjectId, cycleId, type: "MANAGEMENT", status: "SUBMITTED" }, include: { assessor: true } });
  if (mgmt) chips.push({ key: "mgmt", label: `Management · ${mgmt.assessor.firstName}`, assessmentId: mgmt.id });

  return chips;
}

export async function getExtractionTab(subjectId: string, assessorKey: string | undefined, revealPeers: boolean) {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const chips = await getAssessorChips(subjectId, cycle.id, revealPeers);
  const selectedKey = assessorKey && chips.some((c) => c.key === assessorKey) ? assessorKey : chips[0]?.key;
  const selected = chips.find((c) => c.key === selectedKey);

  if (!selected) {
    return { chips, selectedKey: null, rows: [] as never[], opens: [] as never[], reflection: null };
  }

  const assessment = await prisma.assessment.findUniqueOrThrow({
    where: { id: selected.assessmentId },
    include: { scaleAnswers: { include: { question: true } }, openAnswers: { include: { prompt: true } }, assessor: true },
  });
  const isSelfAssessor = assessment.type === "SELF";

  const questions = await prisma.question.findMany({ orderBy: { order: "asc" } });
  const rows = questions.map((q) => {
    const answer = assessment.scaleAnswers.find((a) => a.questionId === q.id);
    return {
      question: isSelfAssessor ? q.selfText : `${subject.firstName} ${q.otherText}`,
      value: answer?.value ?? null,
      anchor: answer ? anchorFor(answer.value) : "—",
    };
  });

  const prompts = await getAssessmentPrompts();
  const opens = prompts.map((p) => {
    const answer = assessment.openAnswers.find((a) => a.promptId === p.id);
    return {
      prompt: isSelfAssessor ? p.selfPrompt : (p.otherPromptTemplate ?? p.selfPrompt).replace("{first}", subject.firstName),
      text: answer?.text || "—",
    };
  });

  const reflectionRequest = await prisma.reflectionRequest.findUnique({ where: { userId_cycleId: { userId: subjectId, cycleId: cycle.id } } });
  let reflection: { prompt: string; text: string }[] | null = null;
  if (reflectionRequest?.fulfilledAt) {
    const reflectionAssessment = await prisma.assessment.findUnique({
      where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "QUALITATIVE", assessorId: subjectId, subjectId } },
      include: { openAnswers: { include: { prompt: true } } },
    });
    const reflectionPrompts = await prisma.openQuestionPrompt.findMany({ where: { kind: "REFLECTION" }, orderBy: { order: "asc" } });
    reflection = reflectionPrompts.map((p) => ({
      prompt: p.selfPrompt,
      text: reflectionAssessment?.openAnswers.find((a) => a.promptId === p.id)?.text || "—",
    }));
  }

  return { chips, selectedKey, rows, opens, reflection };
}

export async function getCleanReportTab(subjectId: string) {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const competencies = await getCompetencies();
  const bundle = await getSubjectProfileBundle(subjectId, cycle.id);
  const benchmark = await getBenchmark(subject.benchmarkKey);
  const history = await getHistory(subjectId);
  const overall = bundle.overall ?? 0;
  const previous = history.length ? history[history.length - 1].value : undefined;

  const compTable = competencies.map((c, i) => {
    const prof = bundle.profile?.[i] ?? 0;
    const bench = benchmark?.[i] ?? 0;
    const gap = prof - bench;
    return {
      label: c.fullLabel,
      self: bundle.self ? fmt(bundle.self.values[i]) : "—",
      peer: bundle.peer ? fmt(bundle.peer.values[i]) : "—",
      mgmt: bundle.management ? fmt(bundle.management.values[i]) : "—",
      profile: bundle.isComplete ? fmt(prof) : "—",
      benchmark: benchmark ? fmt(bench) : "—",
      gap: bundle.isComplete && benchmark ? (gap >= 0 ? "+" : "−") + fmt(Math.abs(gap)) : "—",
      gapPositive: gap >= 0,
    };
  });

  return {
    isComplete: bundle.isComplete,
    overall: fmt(overall),
    delta: delta(overall, previous),
    axisLabels: competencies.map((c) => c.key),
    self: bundle.self ? [{ name: "Self", color: "var(--accent-secondary)", values: bundle.self.values }] : null,
    peer: bundle.peer ? [{ name: "Peers", color: "#44403A", values: bundle.peer.values }] : null,
    management: bundle.management ? [{ name: "Management", color: "var(--accent)", values: bundle.management.values }] : null,
    profile: bundle.profile ? [{ name: "Profile", color: "var(--accent)", values: bundle.profile, fillOpacity: 0.18 }] : null,
    compTable,
    trendHistory: [...history.map((h) => h.value), overall],
    trendCycles: [...history.map((h) => h.label), cycle.label],
  };
}

export async function getReportHeader(subjectId: string) {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const stage = await getStageOf(subjectId, cycle.id);
  return {
    subject,
    cycle,
    stage,
    stageLabel: stageLabel(stage),
    nextAction: nextStageAction(stage),
    stageNote:
      stage === 0
        ? "Visible to People & Culture only."
        : stage === 1
        ? `Visible to ${subject.firstName}'s manager — awaiting reflection and final release.`
        : `Released — visible to ${subject.firstName} and their manager.`,
  };
}
