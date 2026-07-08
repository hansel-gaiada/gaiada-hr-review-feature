import { requireUser } from "@/lib/session";
import { resolveExportAccess } from "@/lib/export/access";
import { buildExportPayload } from "@/lib/export/payload";
import { payloadToCsv } from "@/lib/export/csv";
import { payloadToPdf } from "@/lib/export/pdf";
import { parseSections, fileResponse, safeSlug } from "@/lib/export/handler";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const viewer = await requireUser();
  const { userId } = await params;
  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const revealPeers = url.searchParams.get("reveal") === "1";

  const access = await resolveExportAccess({ id: viewer.id, role: viewer.role }, userId);
  if (!access.allowed) {
    return new Response("This report isn't available to you, or hasn't been released yet.", { status: 403 });
  }

  const sections = parseSections(url.searchParams.get("sections"));
  const payload = await buildExportPayload(userId, sections, access, revealPeers);

  await prisma.auditLog.create({
    data: { action: "RESULTS_EXPORTED", actorId: viewer.id, targetId: userId, metadata: { format, sections, reveal: revealPeers && access.canRevealPeers } },
  });

  const slug = safeSlug(payload.subject.name);
  if (format === "pdf") {
    const pdf = await payloadToPdf(payload);
    return fileResponse(pdf, `gaiada-${slug}.pdf`, "application/pdf");
  }
  return fileResponse(payloadToCsv(payload), `gaiada-${slug}.csv`, "text/csv; charset=utf-8");
}
