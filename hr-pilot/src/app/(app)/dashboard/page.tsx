import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { getStaffDashboardData } from "@/lib/data/dashboard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Separator } from "@/components/ui/Separator";
import { requestReflectionAction } from "@/app/actions/dashboard-actions";

export default async function DashboardPage() {
  const user = await requireStaff();
  const data = await getStaffDashboardData(user.id);

  const homeIntro = data.isManager
    ? "Your own reviews, and portraits of your team. Each takes about six minutes — the honesty is the hard part."
    : "A few short assessments shape this cycle: your own portrait, and a quiet word on your colleagues. About six minutes each.";

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>
        Mid-Year Review — open now
      </div>
      <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, margin: "15px 0 10px" }}>
        Welcome back, {user.firstName}.
      </h1>
      <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.65, maxWidth: 620, margin: 0 }}>{homeIntro}</p>

      <div style={{ marginTop: 40, maxWidth: 620 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
          <span style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.7 }}>{data.progressLabel}</span>
          <span style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{data.progressPct}%</span>
        </div>
        <div style={{ height: 2, background: "color-mix(in srgb, var(--hairline) 12%, transparent)" }}>
          <div style={{ height: 2, background: "var(--accent)", width: `${data.progressPct}%`, transition: "width 520ms var(--ease-luxury)" }} />
        </div>
      </div>

      <div style={{ marginTop: 60 }}>
        <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.7 }}>Your assessments</div>
        <Separator style={{ marginTop: 15 }} />
        {data.tasks.map((t) => (
          <div key={t.key} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "15px 20px", padding: "30px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
            <div>
              <div style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>{t.kind}</div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "32px", marginTop: 8 }}>{t.title}</div>
              <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 4 }}>{t.meta}</div>
            </div>
            <div>
              {t.done ? (
                <Badge variant="accent">Complete</Badge>
              ) : t.href ? (
                <Link href={t.href}>
                  <Button size="sm" variant="ghost">Begin</Button>
                </Link>
              ) : null}
            </div>
          </div>
        ))}
        <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 15 }}>
          Peer reviews are anonymized before anyone — including management — reads them.
        </div>
      </div>

      {data.isManager && (
        <div style={{ marginTop: 60 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 15, flexWrap: "wrap" }}>
            <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.7 }}>Your team · management assessments</div>
            {data.canExportTeam && (
              <div style={{ display: "flex", gap: 15 }}>
                <a href="/api/export/bundle?format=pdf" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Export team · PDF</a>
                <a href="/api/export/bundle?format=csv" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>CSV</a>
              </div>
            )}
          </div>
          <Separator style={{ marginTop: 15 }} />
          {data.teamRows.map((r) => (
            <div key={r.userId} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "15px 20px", padding: "25px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "30px" }}>{r.name}</div>
                <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 2 }}>{r.roleTitle}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
                {r.managementDone ? (
                  <Badge variant="accent">Assessed</Badge>
                ) : (
                  <Link href={r.managementHref}>
                    <Button size="sm" variant="ghost">Begin</Button>
                  </Link>
                )}
                {r.canView && (
                  <Link href={`/results/${r.userId}`} style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>
                    View profile
                  </Link>
                )}
                {r.canAsk && (
                  <form action={requestReflectionAction.bind(null, r.userId)}>
                    <Button size="sm" variant="ghost" type="submit">Request reflection</Button>
                  </form>
                )}
                {r.asked && <Badge variant="outline" style={{ opacity: 0.7 }}>Reflection requested</Badge>}
                {r.reflectionReceived && <Badge variant="accent">Reflection received</Badge>}
                {!r.canView && <Badge variant="outline" style={{ opacity: 0.6 }}>{r.stageLabel}</Badge>}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 60, background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
        <div>
          <div style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Your profile</div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "32px", marginTop: 10 }}>The shape of your year.</div>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 4 }}>
            {data.resultsReleased ? "Released by People & Culture." : "Sealed until People & Culture completes the final review."}
          </div>
        </div>
        <div>
          {data.resultsReleased ? (
            <Link href={`/results/${user.id}`}>
              <Button size="sm" variant="ghost">View results</Button>
            </Link>
          ) : (
            <Badge variant="outline" style={{ opacity: 0.6 }}>Sealed</Badge>
          )}
        </div>
      </div>
    </div>
  );
}
