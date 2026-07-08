import Link from "next/link";
import { requireHR } from "@/lib/session";
import { bundleSubjectIds } from "@/lib/export/access";
import { prisma } from "@/lib/prisma";
import { ExportControls } from "@/components/export/ExportControls";

export default async function HRExportPage() {
  const hr = await requireHR();
  const ids = await bundleSubjectIds({ id: hr.id, role: "HR" });
  const people = ids.length
    ? await prisma.user.findMany({ where: { id: { in: ids } }, orderBy: { name: "asc" } })
    : [];

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <Link href="/hr" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>← The review room</Link>
      <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(28px,4vw,36px)", lineHeight: 1.3, margin: "20px 0 10px" }}>Export results.</h1>
      <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.65, maxWidth: 620, margin: 0 }}>
        Download a single bundled file with every complete profile, or export one person at a time from their report. Choose exactly which sections to include.
      </p>

      <div style={{ marginTop: 30, maxWidth: 620 }}>
        <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65, marginBottom: 12 }}>
          Bundle — all complete profiles ({people.length})
        </div>
        {people.length ? (
          <ExportControls base="/api/export/bundle" chooseSections canReveal />
        ) : (
          <div style={{ fontSize: 14, opacity: 0.6 }}>No complete profiles to bundle yet — reports unlock once self, peer, and management assessments are all in.</div>
        )}
      </div>

      {people.length > 0 && (
        <div style={{ marginTop: 50 }}>
          <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Individual reports</div>
          <div style={{ height: "0.5px", background: "var(--hairline)", opacity: 0.18, marginTop: 12 }} />
          {people.map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, padding: "18px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, lineHeight: "26px" }}>{p.name}</div>
                <div style={{ fontSize: 12, opacity: 0.55 }}>{p.roleTitle} · {p.department}</div>
              </div>
              <div style={{ display: "flex", gap: 15 }}>
                <a href={`/api/export/results/${p.id}?format=pdf`} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>PDF</a>
                <a href={`/api/export/results/${p.id}?format=csv`} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>CSV</a>
                <Link href={`/hr/reports/${p.id}`} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>Report</Link>
              </div>
            </div>
          ))}
          <div style={{ fontSize: 12, opacity: 0.55, marginTop: 12 }}>The quick PDF/CSV links above export all sections. For section-by-section control (and revealing peer identities), open the report.</div>
        </div>
      )}
    </div>
  );
}
