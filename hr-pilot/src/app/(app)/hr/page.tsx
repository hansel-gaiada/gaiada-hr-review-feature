import Link from "next/link";
import { requireHR } from "@/lib/session";
import { getHRRosterData } from "@/lib/data/dashboard";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";

export default async function HRRosterPage() {
  await requireHR();
  const roster = await getHRRosterData();

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>People &amp; Culture</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, margin: "15px 0 10px" }}>The review room.</h1>
          <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.65, maxWidth: 620, margin: 0 }}>
            Every submission, every profile, every release decision — gathered in one quiet place. Reports unlock once all three assessments are complete.
          </p>
        </div>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <Link href="/hr/questionnaire" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>
            Questionnaire
          </Link>
          <Link href="/hr/export" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>
            Export
          </Link>
          <Link href="/hr/settings" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>
            AI settings
          </Link>
        </div>
      </div>

      <div style={{ overflowX: "auto", marginTop: 50 }}>
        <div style={{ minWidth: 820 }}>
          <div style={{ display: "grid", gridTemplateColumns: "2.2fr 1fr 1fr 1.2fr 0.8fr 2fr", gap: 15, paddingBottom: 15, borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 25%, transparent)" }}>
            {["Employee", "Self", "Peers", "Management", "Profile", "Actions"].map((h) => (
              <span key={h} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>{h}</span>
            ))}
          </div>
          {roster.map((r) => (
            <div key={r.userId} style={{ display: "grid", gridTemplateColumns: "2.2fr 1fr 1fr 1.2fr 0.8fr 2fr", gap: 15, alignItems: "center", padding: "25px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, lineHeight: "28px" }}>{r.name}</div>
                <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{r.roleTitle} · {r.department}</div>
              </div>
              <span style={{ fontSize: 12, opacity: 0.7 }}>{r.selfStatus}</span>
              <span style={{ fontSize: 12, opacity: 0.7 }}>{r.peerStatus}</span>
              <span style={{ fontSize: 12, opacity: 0.7 }}>{r.managementStatus}</span>
              <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "28px" }}>{r.overall}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {r.canOpen ? (
                  <>
                    <Link href={`/hr/reports/${r.userId}`}>
                      <Button size="sm" variant="ghost">Open report</Button>
                    </Link>
                    <Badge variant="outline" style={{ opacity: 0.7 }}>{r.stageLabel}</Badge>
                  </>
                ) : (
                  <span style={{ fontSize: 12, opacity: 0.5 }}>Awaiting submissions</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Separator style={{ marginTop: 30 }} />
      <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 15 }}>
        Release happens in two stages — first to the employee&rsquo;s manager, who may request a written reflection, then to the employee. No one ever sees another person&rsquo;s profile; peer identities stay masked unless explicitly revealed here.
      </div>
    </div>
  );
}
