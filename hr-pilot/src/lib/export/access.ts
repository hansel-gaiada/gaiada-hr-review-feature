import { prisma } from "@/lib/prisma";
import { getActiveCycle } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getStageOf } from "@/lib/data/profile";
import { canViewResults, canRevealPeerIdentities } from "@/lib/domain/access";

export type ExportSection = "clean" | "extraction" | "ai" | "reflection";
export const ALL_SECTIONS: ExportSection[] = ["clean", "extraction", "ai", "reflection"];

export type ExportAccess = {
  allowed: boolean;
  /** Sections this viewer may include for this subject. */
  availableSections: ExportSection[];
  /** Employees get only an aggregate profile summary, never the per-assessor split. */
  aggregateOnly: boolean;
  /** Only HR may unmask peer reviewers (and only when they explicitly ask). */
  canRevealPeers: boolean;
};

type Viewer = { id: string; role: "STAFF" | "HR" };

export async function resolveExportAccess(viewer: Viewer, subjectId: string): Promise<ExportAccess> {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUnique({ where: { id: subjectId } });
  const deny: ExportAccess = { allowed: false, availableSections: [], aggregateOnly: false, canRevealPeers: false };
  if (!subject) return deny;

  const bundle = await getSubjectProfileBundle(subjectId, cycle.id);
  const stage = await getStageOf(subjectId, cycle.id);
  const isSelf = viewer.id === subjectId;
  const isDirectManager = subject.managerId === viewer.id;

  const canView = canViewResults({ viewerRole: viewer.role, isSelf, isDirectManager, stage, isComplete: bundle.isComplete });
  if (!canView) return deny;

  if (viewer.role === "HR") {
    return { allowed: true, availableSections: ALL_SECTIONS, aggregateOnly: false, canRevealPeers: canRevealPeerIdentities("HR") };
  }
  if (isDirectManager) {
    // Manager sees the full breakdown they already see on the results page,
    // but never peer identities.
    return { allowed: true, availableSections: ALL_SECTIONS, aggregateOnly: false, canRevealPeers: false };
  }
  if (isSelf) {
    // Employees: only their own aggregate summary.
    return { allowed: true, availableSections: ["clean"], aggregateOnly: true, canRevealPeers: false };
  }
  return deny;
}

/** Subjects a viewer may include in a bundle export. */
export async function bundleSubjectIds(viewer: Viewer): Promise<string[]> {
  if (viewer.role === "HR") {
    const staff = await prisma.user.findMany({ where: { systemRole: "STAFF" }, orderBy: { name: "asc" }, select: { id: true } });
    const ids: string[] = [];
    for (const s of staff) {
      const access = await resolveExportAccess(viewer, s.id);
      if (access.allowed) ids.push(s.id);
    }
    return ids;
  }
  // Manager: direct reports they can currently view.
  const reports = await prisma.user.findMany({ where: { managerId: viewer.id }, orderBy: { name: "asc" }, select: { id: true } });
  const ids: string[] = [];
  for (const r of reports) {
    const access = await resolveExportAccess(viewer, r.id);
    if (access.allowed) ids.push(r.id);
  }
  return ids;
}
