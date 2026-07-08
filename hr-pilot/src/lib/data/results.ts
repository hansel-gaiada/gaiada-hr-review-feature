import { prisma } from "@/lib/prisma";
import { getActiveCycle, getCompetencies } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getStageOf, getBenchmark, getHistory } from "@/lib/data/profile";
import { canViewResults } from "@/lib/domain/access";
import { delta, fmt, rankStrengthsAndGrowths } from "@/lib/domain/scoring";
import { anchorFor } from "@/lib/domain/constants";

export async function getResultsViewModel(viewerId: string, viewerRole: "STAFF" | "HR", subjectId: string) {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUnique({ where: { id: subjectId } });
  if (!subject) return null;

  const bundle = await getSubjectProfileBundle(subjectId, cycle.id);
  const stage = await getStageOf(subjectId, cycle.id);
  const isSelf = viewerId === subjectId;
  const isDirectManager = subject.managerId === viewerId;

  const open = canViewResults({ viewerRole, isSelf, isDirectManager, stage, isComplete: bundle.isComplete });

  if (!open) {
    return { open: false as const, name: subject.name };
  }

  const competencies = await getCompetencies();
  const axisLabels = competencies.map((c) => c.key);
  const benchmark = await getBenchmark(subject.benchmarkKey);
  const history = await getHistory(subjectId);
  const overall = bundle.overall!;
  const previous = history.length ? history[history.length - 1].value : undefined;

  const ranked = competencies.map((c, i) => ({ label: c.fullLabel, key: c.key, value: bundle.profile![i], benchmark: benchmark?.[i] ?? null }));
  const { strengths, growths } = rankStrengthsAndGrowths(ranked, 2);

  return {
    open: true as const,
    subject: { id: subject.id, name: subject.name, roleTitle: subject.roleTitle, department: subject.department },
    stage,
    isSelf,
    axisLabels,
    overall: fmt(overall),
    delta: delta(overall, previous),
    self: bundle.self ? { avg: fmt(bundle.self.overall), values: bundle.self.values } : null,
    peer: bundle.peer ? { avg: fmt(bundle.peer.overall), values: bundle.peer.values, reviewerCount: bundle.peer.reviewerCount } : null,
    management: bundle.management ? { avg: fmt(bundle.management.overall), values: bundle.management.values } : null,
    profile: bundle.profile!,
    profileAvg: fmt(overall),
    benchmark,
    strengths: strengths.map((s) => ({ label: s.label, value: fmt(s.value), anchor: anchorFor(s.value) })),
    growths: growths.map((s) => ({ label: s.label, value: fmt(s.value), anchor: anchorFor(s.value) })),
    profileRows: ranked.map((r) => ({ label: r.key, fullLabel: r.label, value: fmt(r.value), pct: (r.value / 5) * 100, benchmark: r.benchmark != null ? fmt(r.benchmark) : "—" })),
    trendHistory: [...history.map((h) => h.value), overall],
    trendCycles: [...history.map((h) => h.label), cycle.label],
  };
}
