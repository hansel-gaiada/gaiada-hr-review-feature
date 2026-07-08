import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getResultsViewModel } from "@/lib/data/results";
import { Badge } from "@/components/ui/Badge";
import { SpiderChart } from "@/components/charts/SpiderChart";
import { TrendChart } from "@/components/charts/TrendChart";
import { ExportControls } from "@/components/export/ExportControls";
import { resolveExportAccess } from "@/lib/export/access";

type Layout = "gallery" | "overlay" | "focus";

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ layout?: string }>;
}) {
  const user = await requireUser();
  const { userId } = await params;
  const { layout: layoutParam } = await searchParams;
  const layout: Layout = layoutParam === "overlay" || layoutParam === "focus" ? layoutParam : "gallery";

  const vm = await getResultsViewModel(user.id, user.role, userId);

  if (!vm) {
    return <div>Profile not found.</div>;
  }

  const exportAccess = vm.open
    ? await resolveExportAccess({ id: user.id, role: user.role }, userId)
    : { allowed: false, availableSections: [], aggregateOnly: false, canRevealPeers: false };

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <Link href={user.role === "HR" ? "/hr" : "/dashboard"} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>
        ← Dashboard
      </Link>

      {!vm.open && (
        <div style={{ textAlign: "center", padding: "100px 20px" }}>
          <Badge variant="outline">Sealed</Badge>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(28px,4vw,36px)", lineHeight: 1.3, marginTop: 25 }}>Still sealed.</div>
          <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.6, maxWidth: 420, margin: "15px auto 0" }}>
            {vm.name}&rsquo;s profile becomes visible once People &amp; Culture completes the final review and releases it.
          </p>
        </div>
      )}

      {vm.open && (
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 20, marginTop: 40 }}>
            <div>
              <div style={{ fontSize: 12, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Profile</div>
              <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, margin: "15px 0 5px" }}>{vm.subject.name}</h1>
              <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>
                {vm.subject.roleTitle} · {vm.subject.department}
                {vm.stage >= 2 ? " · Released" : " · With management"}
              </div>
              {!vm.isSelf && vm.stage === 1 && (
                <div style={{ fontSize: 12, lineHeight: "18px", color: "var(--accent)", marginTop: 6 }}>
                  Visible to management only — not yet released to {vm.subject.name.split(" ")[0]}.
                </div>
              )}
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 52, lineHeight: 1 }}>{vm.overall}</div>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, marginTop: 6 }}>Overall · of 5.0</div>
              <div style={{ fontSize: 12, lineHeight: "18px", color: "var(--accent)", marginTop: 2 }}>{vm.delta}</div>
            </div>
          </div>

          {exportAccess.allowed && (
            <div style={{ marginTop: 30 }}>
              <ExportControls
                base={`/api/export/results/${userId}`}
                chooseSections={!exportAccess.aggregateOnly}
                canReveal={exportAccess.canRevealPeers}
                compact
              />
            </div>
          )}

          <div style={{ display: "flex", gap: 30, borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", marginTop: 40 }}>
            {(["gallery", "overlay", "focus"] as Layout[]).map((l) => (
              <Link
                key={l}
                href={`?layout=${l}`}
                style={{
                  fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", paddingBottom: 12,
                  borderBottom: layout === l ? "1px solid var(--accent)" : "1px solid transparent", opacity: layout === l ? 1 : 0.55, color: "var(--text-primary)",
                }}
              >
                {l === "gallery" ? "Gallery" : l === "overlay" ? "Overlay" : "Profile focus"}
              </Link>
            ))}
          </div>

          {layout === "gallery" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginTop: 40 }}>
              {[
                { title: "Self portrait", data: vm.self, cap: `How ${vm.subject.name.split(" ")[0]} sees the year.` },
                { title: "Peer review", data: vm.peer, cap: `${vm.peer?.reviewerCount ?? 0} reviewers · identities protected` },
                { title: "Management", data: vm.management, cap: "One voice, weighed equally." },
              ].map((gc) => (
                <div key={gc.title} style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                    <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>{gc.title}</span>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "26px" }}>{gc.data?.avg ?? "—"}</span>
                  </div>
                  {gc.data && (
                    <SpiderChart labels={vm.axisLabels} series={[{ name: gc.title, color: "var(--accent-secondary)", values: gc.data.values }]} showLegend={false} className="mt-[15px]" />
                  )}
                  <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 10 }}>{gc.cap}</div>
                </div>
              ))}
              <div style={{ background: "var(--surface-card)", border: "0.5px solid var(--accent)", padding: 30 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Profile summary</span>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "26px" }}>{vm.profileAvg}</span>
                </div>
                <SpiderChart labels={vm.axisLabels} series={[{ name: "Profile", color: "var(--accent)", values: vm.profile, fillOpacity: 0.18 }]} benchmark={vm.benchmark} showLegend={false} className="mt-[15px]" />
                <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 10 }}>The average of all three perspectives, against the role benchmark (dashed).</div>
              </div>
            </div>
          )}

          {layout === "overlay" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 40, marginTop: 40, alignItems: "start" }}>
              <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
                <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Three perspectives, one chart</span>
                <SpiderChart
                  labels={vm.axisLabels}
                  series={[
                    vm.self && { name: "Self", color: "var(--accent-secondary)", values: vm.self.values, fillOpacity: 0.06 },
                    vm.peer && { name: "Peers", color: "#44403A", values: vm.peer.values, fillOpacity: 0.05 },
                    vm.management && { name: "Management", color: "var(--accent)", values: vm.management.values, fillOpacity: 0.06 },
                  ].filter(Boolean) as { name: string; color: string; values: number[]; fillOpacity: number }[]}
                  benchmark={vm.benchmark}
                  className="mt-[15px]"
                />
              </div>
              <div>
                <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Profile summary · by competency</span>
                <div style={{ marginTop: 15 }}>
                  {vm.profileRows.map((pr) => (
                    <div key={pr.label} style={{ display: "flex", alignItems: "center", gap: 15, padding: "12px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
                      <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.65, width: 120, flexShrink: 0 }}>{pr.label}</span>
                      <div style={{ flex: 1, height: 2, background: "color-mix(in srgb, var(--hairline) 12%, transparent)" }}>
                        <div style={{ height: 2, background: "var(--accent)", width: `${pr.pct}%` }} />
                      </div>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 18, lineHeight: "24px", width: 38, textAlign: "right" }}>{pr.value}</span>
                      <span style={{ fontSize: 11, opacity: 0.45, width: 56 }}>bm {pr.benchmark}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {layout === "focus" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, marginTop: 40, alignItems: "start" }}>
              <div style={{ background: "var(--surface-card)", border: "0.5px solid var(--accent)", padding: 30 }}>
                <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Profile summary</span>
                <SpiderChart labels={vm.axisLabels} series={[{ name: "Profile", color: "var(--accent)", values: vm.profile, fillOpacity: 0.18 }]} benchmark={vm.benchmark} className="mt-[15px]" />
              </div>
              <div style={{ display: "grid", gap: 20 }}>
                {[
                  { title: "Self portrait", data: vm.self },
                  { title: "Peer review", data: vm.peer },
                  { title: "Management", data: vm.management },
                ].filter((gc) => gc.data).map((gc) => (
                  <div key={gc.title} style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: "20px 30px", display: "grid", gridTemplateColumns: "1fr 130px", gap: 15, alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>{gc.title}</div>
                      <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 28, lineHeight: "34px", marginTop: 6 }}>{gc.data!.avg}</div>
                    </div>
                    <SpiderChart labels={vm.axisLabels} series={[{ name: gc.title, color: "var(--accent-secondary)", values: gc.data!.values }]} showLegend={false} showLabels={false} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginTop: 40 }}>
            <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Strengths</div>
              {vm.strengths.map((s) => (
                <div key={s.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 15, padding: "15px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
                  <div>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, lineHeight: "26px" }}>{s.label}</div>
                    <div style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.5, marginTop: 2 }}>{s.anchor}</div>
                  </div>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "28px" }}>{s.value}</span>
                </div>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>To cultivate</div>
              {vm.growths.map((s) => (
                <div key={s.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 15, padding: "15px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
                  <div>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, lineHeight: "26px" }}>{s.label}</div>
                    <div style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.5, marginTop: 2 }}>{s.anchor}</div>
                  </div>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "28px" }}>{s.value}</span>
                </div>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Growth · cycle over cycle</div>
              <TrendChart history={vm.trendHistory} cycles={vm.trendCycles} className="mt-[15px]" />
            </div>
          </div>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 20 }}>
            Peer data is aggregated from submitted reviews and anonymized before anyone — at any level — reads it.
          </div>
        </div>
      )}
    </div>
  );
}
