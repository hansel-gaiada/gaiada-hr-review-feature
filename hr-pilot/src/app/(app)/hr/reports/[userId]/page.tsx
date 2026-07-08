import Link from "next/link";
import { requireHR } from "@/lib/session";
import { getReportHeader, getExtractionTab, getCleanReportTab } from "@/lib/data/hr-report";
import { getLatestAIAnalysis } from "@/lib/data/ai-analysis";
import { resolveAIConfig } from "@/lib/ai/config";
import { ExportControls } from "@/components/export/ExportControls";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SpiderChart } from "@/components/charts/SpiderChart";
import { TrendChart } from "@/components/charts/TrendChart";
import { advanceStageAction, resealAction, revealPeerIdentitiesAction } from "@/app/actions/hr-actions";
import { generateAIAnalysisAction } from "@/app/actions/ai-actions";

type Tab = "extract" | "report" | "ai";

export default async function EmployeeReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ tab?: string; assessor?: string; reveal?: string }>;
}) {
  await requireHR();
  const { userId } = await params;
  const { tab: tabParam, assessor, reveal } = await searchParams;
  const tab: Tab = tabParam === "report" || tabParam === "ai" ? tabParam : "extract";
  const revealPeers = reveal === "1";

  const header = await getReportHeader(userId);

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <Link href="/hr" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>← The review room</Link>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 20, marginTop: 40 }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Employee report</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, margin: "15px 0 5px" }}>{header.subject.name}</h1>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{header.subject.roleTitle} · {header.subject.department} · {header.cycle.label}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
            <Badge variant="outline" style={{ opacity: 0.8 }}>{header.stageLabel}</Badge>
            {header.nextAction && (
              <form action={advanceStageAction.bind(null, userId)}>
                <Button size="sm" variant="solid" type="submit">{header.nextAction}</Button>
              </form>
            )}
            {header.stage > 0 && (
              <form action={resealAction.bind(null, userId)}>
                <Button size="sm" variant="ghost" type="submit">Reseal</Button>
              </form>
            )}
          </div>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{header.stageNote}</div>
        </div>
      </div>

      <div style={{ marginTop: 30 }}>
        <ExportControls base={`/api/export/results/${userId}`} chooseSections canReveal compact />
      </div>

      <div style={{ display: "flex", gap: 30, borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", marginTop: 40 }}>
        {[{ key: "extract", label: "Extraction" }, { key: "report", label: "Clean report" }, { key: "ai", label: "AI analysis" }].map((t) => (
          <Link
            key={t.key}
            href={`?tab=${t.key}`}
            style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", paddingBottom: 12, borderBottom: tab === t.key ? "1px solid var(--accent)" : "1px solid transparent", opacity: tab === t.key ? 1 : 0.55, color: "var(--text-primary)" }}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "extract" && <ExtractionTab userId={userId} assessor={assessor} revealPeers={revealPeers} />}
      {tab === "report" && <CleanReportTab userId={userId} />}
      {tab === "ai" && <AITab userId={userId} />}
    </div>
  );
}

async function ExtractionTab({ userId, assessor, revealPeers }: { userId: string; assessor?: string; revealPeers: boolean }) {
  const data = await getExtractionTab(userId, assessor, revealPeers);

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 30, alignItems: "center" }}>
        {data.chips.map((c) => (
          <Link
            key={c.key}
            href={`?tab=extract&assessor=${encodeURIComponent(c.key)}${revealPeers ? "&reveal=1" : ""}`}
            style={{
              border: "0.5px solid color-mix(in srgb, var(--hairline) 30%, transparent)", padding: "8px 15px", fontSize: 11,
              letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", flexShrink: 0,
              background: data.selectedKey === c.key ? "var(--text-primary)" : "transparent",
              color: data.selectedKey === c.key ? "var(--surface-page)" : "var(--text-primary)",
            }}
          >
            {c.label}
          </Link>
        ))}
        {!revealPeers && (
          <form action={revealPeerIdentitiesAction.bind(null, userId)}>
            <Button size="sm" variant="ghost" type="submit">Reveal peer identities</Button>
          </form>
        )}
      </div>
      <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 15 }}>
        {revealPeers ? "Peer identities are visible — the anonymity veil is lifted for this session only." : "Peer identities are masked. Raw submissions are visible to People & Culture only."}
      </div>
      <div style={{ marginTop: 20 }}>
        {data.rows.map((r, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 30, padding: "15px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
            <span style={{ fontSize: 14, lineHeight: "22px", opacity: 0.8, flex: 1 }}>{r.question}</span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 10, flexShrink: 0 }}>
              <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "26px" }}>{r.value ?? "—"}</span>
              <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.5, width: 76 }}>{r.anchor}</span>
            </span>
          </div>
        ))}
      </div>
      {data.opens.map((o, i) => (
        <div key={i} style={{ marginTop: 30 }}>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{o.prompt}</div>
          <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 20, lineHeight: "30px", marginTop: 8 }}>&ldquo;{o.text}&rdquo;</div>
        </div>
      ))}
      {data.reflection && (
        <div style={{ marginTop: 40, background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30 }}>
          <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Employee reflection · after management release</div>
          {data.reflection.map((o, i) => (
            <div key={i} style={{ marginTop: 20 }}>
              <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{o.prompt}</div>
              <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 20, lineHeight: "30px", marginTop: 8 }}>&ldquo;{o.text}&rdquo;</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

async function CleanReportTab({ userId }: { userId: string }) {
  const data = await getCleanReportTab(userId);

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "20px 60px", marginTop: 40 }}>
        <div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 64, lineHeight: 1 }}>{data.isComplete ? data.overall : "—"}</div>
          <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, marginTop: 8 }}>Profile overall · of 5.0</div>
          <div style={{ fontSize: 12, lineHeight: "18px", color: "var(--accent)", marginTop: 2 }}>{data.delta}</div>
        </div>
        <div style={{ flex: 1, minWidth: 280, maxWidth: 420 }}>
          <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Growth · cycle over cycle</div>
          <TrendChart history={data.trendHistory} cycles={data.trendCycles} className="mt-[10px]" />
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginTop: 40 }}>
        {[
          { title: "Self", series: data.self },
          { title: "Peers", series: data.peer },
          { title: "Management", series: data.management },
          { title: "Profile summary", series: data.profile },
        ].map((rc) => (
          <div key={rc.title} style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 20 }}>
            <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>{rc.title}</span>
            {rc.series ? <SpiderChart labels={data.axisLabels} series={rc.series} showLegend={false} className="mt-[10px]" /> : (
              <div style={{ fontSize: 12, opacity: 0.5, marginTop: 20 }}>Not yet submitted.</div>
            )}
          </div>
        ))}
      </div>
      <div style={{ overflowX: "auto", marginTop: 40 }}>
        <div style={{ minWidth: 720 }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 0.7fr 0.7fr 0.7fr 0.7fr 0.9fr 0.7fr", gap: 10, paddingBottom: 12, borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 25%, transparent)" }}>
            {["Competency", "Self", "Peer", "Mgmt", "Profile", "Benchmark", "Δ"].map((h) => (
              <span key={h} style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>{h}</span>
            ))}
          </div>
          {data.compTable.map((c) => (
            <div key={c.label} style={{ display: "grid", gridTemplateColumns: "2fr 0.7fr 0.7fr 0.7fr 0.7fr 0.9fr 0.7fr", gap: 10, alignItems: "baseline", padding: "14px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>
              <span style={{ fontSize: 14, lineHeight: "22px" }}>{c.label}</span>
              <span style={{ fontSize: 14, lineHeight: "22px", opacity: 0.7 }}>{c.self}</span>
              <span style={{ fontSize: 14, lineHeight: "22px", opacity: 0.7 }}>{c.peer}</span>
              <span style={{ fontSize: 14, lineHeight: "22px", opacity: 0.7 }}>{c.mgmt}</span>
              <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 18, lineHeight: "22px" }}>{c.profile}</span>
              <span style={{ fontSize: 14, lineHeight: "22px", opacity: 0.55 }}>{c.benchmark}</span>
              <span style={{ fontSize: 14, lineHeight: "22px", color: c.gapPositive ? "var(--accent)" : "color-mix(in srgb, var(--text-primary) 55%, transparent)" }}>{c.gap}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function AITab({ userId }: { userId: string }) {
  const analysis = await getLatestAIAnalysis(userId);
  // Reflects both the saved /hr/settings provider and env-var fallback, across
  // all providers (Anthropic, OpenAI, DeepSeek, local, custom).
  const configured = !!(await resolveAIConfig());

  return (
    <div style={{ maxWidth: 760 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 15, marginTop: 40 }}>
        <div style={{ fontSize: 12, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>AI analysis · draft for human review</div>
        <form action={generateAIAnalysisAction.bind(null, userId)}>
          <Button size="sm" variant="ghost" type="submit" disabled={!configured}>
            {analysis ? "Regenerate" : "Generate analysis"}
          </Button>
        </form>
      </div>

      {!configured && (
        <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30, marginTop: 20 }}>
          <div style={{ fontSize: 14, lineHeight: "22px", opacity: 0.75 }}>
            No AI provider is configured yet. Configure one at <Link href="/hr/settings" style={{ color: "var(--accent)" }}>/hr/settings</Link> (Anthropic, OpenAI, DeepSeek, a local Ollama/LM Studio server, or any OpenAI-compatible host), or set the matching keys in the environment.
          </div>
        </div>
      )}

      {analysis ? (
        <>
          {analysis.paragraphs.map((p, i) => (
            <p key={i} style={{ fontSize: 16, lineHeight: "28px", opacity: 0.85, margin: "20px 0 0" }}>{p}</p>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginTop: 40 }}>
            <div>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Where they shine</div>
              {analysis.strengths.map((s, i) => (
                <div key={i} style={{ fontSize: 14, lineHeight: "22px", padding: "12px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>{s}</div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.65 }}>Where to invest</div>
              {analysis.growths.map((s, i) => (
                <div key={i} style={{ fontSize: 14, lineHeight: "22px", padding: "12px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 14%, transparent)" }}>{s}</div>
              ))}
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 30, marginTop: 40 }}>
            <span className="luxury-badge luxury-badge--accent">Recommendation</span>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "36px", marginTop: 15 }}>{analysis.recommendation}</div>
          </div>
          <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 20 }}>
            Generated {analysis.generatedAt.toLocaleDateString()} via {analysis.provider.toLowerCase()} ({analysis.model}) from the submitted assessments — a reference for the human decision, never the decision itself.
          </div>
        </>
      ) : (
        configured && <div style={{ fontSize: 14, lineHeight: "22px", opacity: 0.6, marginTop: 30 }}>No analysis has been generated yet for this cycle.</div>
      )}
    </div>
  );
}
