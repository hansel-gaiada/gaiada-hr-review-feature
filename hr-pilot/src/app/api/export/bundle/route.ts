import { requireUser } from "@/lib/session";
import { resolveExportAccess, bundleSubjectIds } from "@/lib/export/access";
import { buildExportPayload, type ExportPayload } from "@/lib/export/payload";
import { bundleToCsv } from "@/lib/export/csv";
import { bundleToPdf } from "@/lib/export/pdf";
import { parseSections, fileResponse } from "@/lib/export/handler";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const viewer = await requireUser();
  // Employees have no bundle — they can only export their own report.
  if (viewer.role !== "HR" && !viewer.isManager) {
    return new Response("Bundle export is available to managers and People & Culture only.", { status: 403 });
  }

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const revealPeers = url.searchParams.get("reveal") === "1";
  const sections = parseSections(url.searchParams.get("sections"));

  const ids = await bundleSubjectIds({ id: viewer.id, role: viewer.role });
  if (ids.length === 0) {
    return new Response("No released, complete profiles are available to bundle yet.", { status: 404 });
  }

  const payloads: ExportPayload[] = [];
  for (const id of ids) {
    const access = await resolveExportAccess({ id: viewer.id, role: viewer.role }, id);
    if (access.allowed) payloads.push(await buildExportPayload(id, sections, access, revealPeers));
  }

  await prisma.auditLog.create({
    data: { action: "RESULTS_BUNDLE_EXPORTED", actorId: viewer.id, metadata: { format, sections, count: payloads.length } },
  });

  const stamp = viewer.role === "HR" ? "all" : "team";
  if (format === "pdf") {
    const pdf = await bundleToPdf(payloads);
    return fileResponse(pdf, `gaiada-results-${stamp}.pdf`, "application/pdf");
  }
  return fileResponse(bundleToCsv(payloads), `gaiada-results-${stamp}.csv`, "text/csv; charset=utf-8");
}
