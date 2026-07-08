import { prisma } from "@/lib/prisma";
import { getActiveCycle, getCompetencies, getAssessmentPrompts, getReflectionPrompts } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getBenchmark, getHistory, getStageOf } from "@/lib/data/profile";
import { fmt, delta } from "@/lib/domain/scoring";
import { anchorFor, stageLabel } from "@/lib/domain/constants";
import type { ExportSection, ExportAccess } from "@/lib/export/access";

export type CleanRow = {
  competency: string;
  self: string; peer: string; mgmt: string; profile: string; benchmark: string; gap: string;
};
export type ExtractionAssessor = {
  label: string;
  rows: { question: string; value: number | null; anchor: string }[];
  opens: { prompt: string; text: string }[];
};

export type ExportPayload = {
  subject: { name: string; roleTitle: string; department: string };
  cycleLabel: string;
  stageLabel: string;
  overall: string;
  delta: string;
  aggregateOnly: boolean;
  axisLabels: string[];
  profileValues: number[]; // per competency, in axis order
  benchmark: number[] | null;
  history: { label: string; value: number }[]; // includes current cycle as last point
  sections: {
    clean?: { rows: CleanRow[] };
    extraction?: { note: string; assessors: ExtractionAssessor[] };
    ai?: { paragraphs: string[]; strengths: string[]; growths: string[]; recommendation: string; provider: string; model: string } | null;
    reflection?: { prompt: string; text: string }[] | null;
  };
};

export async function buildExportPayload(
  subjectId: string,
  requestedSections: ExportSection[],
  access: ExportAccess,
  revealPeers: boolean
): Promise<ExportPayload> {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const competencies = await getCompetencies();
  const axisLabels = competencies.map((c) => c.key);
  const bundle = await getSubjectProfileBundle(subjectId, cycle.id);
  const benchmark = await getBenchmark(subject.benchmarkKey);
  const history = await getHistory(subjectId);
  const stage = await getStageOf(subjectId, cycle.id);
  const overall = bundle.overall ?? 0;
  const previous = history.length ? history[history.length - 1].value : undefined;

  // Only sections both requested AND permitted.
  const sections = requestedSections.filter((s) => access.availableSections.includes(s));
  const effectiveReveal = revealPeers && access.canRevealPeers;

  const payload: ExportPayload = {
    subject: { name: subject.name, roleTitle: subject.roleTitle, department: subject.department },
    cycleLabel: cycle.label,
    stageLabel: stageLabel(stage),
    overall: fmt(overall),
    delta: delta(overall, previous),
    aggregateOnly: access.aggregateOnly,
    axisLabels,
    profileValues: bundle.profile ?? competencies.map(() => 0),
    benchmark,
    history: [...history, { label: cycle.label, value: overall }],
    sections: {},
  };

  // Clean scores — always available where "clean" is requested. For aggregate-only
  // (employees) we still emit the clean table but the PDF/CSV renderers collapse
  // it to the profile column + benchmark only.
  if (sections.includes("clean")) {
    payload.sections.clean = {
      rows: competencies.map((c, i) => {
        const prof = bundle.profile?.[i] ?? 0;
        const bench = benchmark?.[i] ?? 0;
        const gap = prof - bench;
        return {
          competency: c.fullLabel,
          self: bundle.self ? fmt(bundle.self.values[i]) : "—",
          peer: bundle.peer ? fmt(bundle.peer.values[i]) : "—",
          mgmt: bundle.management ? fmt(bundle.management.values[i]) : "—",
          profile: bundle.isComplete ? fmt(prof) : "—",
          benchmark: benchmark ? fmt(bench) : "—",
          gap: bundle.isComplete && benchmark ? (gap >= 0 ? "+" : "−") + fmt(Math.abs(gap)) : "—",
        };
      }),
    };
  }

  if (sections.includes("extraction")) {
    payload.sections.extraction = await buildExtraction(subjectId, cycle.id, subject.firstName, effectiveReveal);
  }

  if (sections.includes("ai")) {
    const ai = await prisma.aIAnalysis.findFirst({ where: { userId: subjectId, cycleId: cycle.id }, orderBy: { generatedAt: "desc" } });
    payload.sections.ai = ai
      ? {
          paragraphs: ai.paragraphs as string[],
          strengths: ai.strengths as string[],
          growths: ai.growths as string[],
          recommendation: ai.recommendation,
          provider: ai.provider,
          model: ai.model,
        }
      : null;
  }

  if (sections.includes("reflection")) {
    const request = await prisma.reflectionRequest.findUnique({ where: { userId_cycleId: { userId: subjectId, cycleId: cycle.id } } });
    if (request?.fulfilledAt) {
      const reflectionAssessment = await prisma.assessment.findUnique({
        where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "QUALITATIVE", assessorId: subjectId, subjectId } },
        include: { openAnswers: true },
      });
      const prompts = await getReflectionPrompts();
      payload.sections.reflection = prompts.map((p) => ({
        prompt: p.selfPrompt,
        text: reflectionAssessment?.openAnswers.find((a) => a.promptId === p.id)?.text || "—",
      }));
    } else {
      payload.sections.reflection = null;
    }
  }

  return payload;
}

async function buildExtraction(subjectId: string, cycleId: string, firstName: string, revealPeers: boolean) {
  const questions = await prisma.question.findMany({ orderBy: { order: "asc" } });
  const prompts = await getAssessmentPrompts();
  const assessments = await prisma.assessment.findMany({
    where: { subjectId, cycleId, status: "SUBMITTED", type: { in: ["SELF", "PEER", "MANAGEMENT"] } },
    include: { scaleAnswers: true, openAnswers: true, assessor: true },
    orderBy: [{ type: "asc" }, { id: "asc" }],
  });

  let peerIndex = 0;
  const assessors: ExtractionAssessor[] = assessments.map((a) => {
    let label: string;
    if (a.type === "SELF") label = `Self · ${firstName}`;
    else if (a.type === "MANAGEMENT") label = `Management · ${a.assessor.firstName}`;
    else {
      const letter = String.fromCharCode(65 + peerIndex++);
      label = revealPeers ? a.assessor.name : `Peer ${letter}`;
    }
    const isSelf = a.type === "SELF";
    return {
      label,
      rows: questions.map((q) => {
        const ans = a.scaleAnswers.find((s) => s.questionId === q.id);
        return {
          question: isSelf ? q.selfText : `${firstName} ${q.otherText}`,
          value: ans?.value ?? null,
          anchor: ans ? anchorFor(ans.value) : "—",
        };
      }),
      opens: prompts.map((p) => ({
        prompt: isSelf ? p.selfPrompt : (p.otherPromptTemplate ?? p.selfPrompt).replace("{first}", firstName),
        text: a.openAnswers.find((o) => o.promptId === p.id)?.text || "—",
      })),
    };
  });

  return {
    note: revealPeers ? "Peer identities revealed (audited)." : "Peer identities masked.",
    assessors,
  };
}
