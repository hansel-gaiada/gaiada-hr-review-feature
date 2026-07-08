"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SpiderChart } from "@/components/charts/SpiderChart";
import { Button } from "@/components/ui/Button";
import { ANCHORS } from "@/lib/domain/constants";
import { saveScaleAnswer, saveOpenAnswer, submitAssessment } from "@/app/actions/quiz-actions";
import type { AssessmentTypeParam } from "@/lib/data/assessment";

type Competency = { id: string; key: string; fullLabel: string };
type Question = { id: string; order: number; competencyId: string; selfText: string; otherText: string };
type Prompt = { id: string; order: number; selfPrompt: string; otherPromptTemplate: string | null };

type Props = {
  assessmentId: string;
  type: AssessmentTypeParam;
  subject: { id: string; firstName: string; name: string; roleTitle: string };
  me: { firstName: string; name: string };
  competencies: Competency[];
  questions: Question[];
  prompts: Prompt[];
  initialAnswers: Record<string, number>;
  initialOpens: Record<string, string>;
  alreadySubmitted: boolean;
};

type Step = "intro" | "question" | "milestone" | "open" | "review" | "done";

function byCompetencyAverage(answers: Record<string, number>, questions: Question[], competencies: Competency[]) {
  return competencies.map((c) => {
    const vals = questions.filter((q) => q.competencyId === c.id).map((q) => answers[q.id]).filter(Boolean);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  });
}

export function QuizClient({ assessmentId, type, subject, me, competencies, questions, prompts, initialAnswers, initialOpens, alreadySubmitted }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const isQualitative = type === "qualitative";
  const isSelf = type === "self";

  const [step, setStep] = useState<Step>(alreadySubmitted ? "done" : "intro");
  const [i, setI] = useState(0);
  const [oi, setOi] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers);
  const [opens, setOpens] = useState<Record<string, string>>(initialOpens);
  const [milestoneShown, setMilestoneShown] = useState(false);
  const [error, setError] = useState("");
  const [nextTask, setNextTask] = useState<{ label: string; href: string } | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (advanceTimer.current) clearTimeout(advanceTimer.current); }, []);

  const axisLabels = useMemo(() => competencies.map((c) => c.key), [competencies]);
  const sortedQuestions = useMemo(() => [...questions].sort((a, b) => a.order - b.order), [questions]);
  const sortedPrompts = useMemo(() => [...prompts].sort((a, b) => a.order - b.order), [prompts]);
  const currentQuestion = sortedQuestions[i];
  const currentPrompt = sortedPrompts[oi];

  const statementText = currentQuestion ? (isSelf ? currentQuestion.selfText : `${subject.firstName} ${currentQuestion.otherText}`) : "";
  const openPromptText = currentPrompt
    ? isSelf || isQualitative
      ? currentPrompt.selfPrompt
      : (currentPrompt.otherPromptTemplate ?? currentPrompt.selfPrompt).replace("{first}", subject.firstName)
    : "";

  function advance() {
    if (i === 6 && !milestoneShown) {
      setStep("milestone");
      return;
    }
    if (i >= sortedQuestions.length - 1) {
      setStep("open");
      setOi(0);
      return;
    }
    setI(i + 1);
  }

  function pick(value: number) {
    if (!currentQuestion) return;
    setAnswers((a) => ({ ...a, [currentQuestion.id]: value }));
    startTransition(() => {
      saveScaleAnswer(assessmentId, currentQuestion.id, value).catch(() => setError("Couldn't save that answer — check your connection and try again."));
    });
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(advance, 340);
  }

  function backQ() {
    if (step === "question" && i > 0) setI(i - 1);
    else if (step === "open") {
      if (oi > 0) setOi(0);
      else if (isQualitative) setStep("intro");
      else { setStep("question"); setI(sortedQuestions.length - 1); }
    } else if (step === "review") {
      setStep("open");
      setOi(sortedPrompts.length - 1);
    }
  }

  function openChange(text: string) {
    if (!currentPrompt) return;
    setOpens((o) => ({ ...o, [currentPrompt.id]: text }));
  }

  function openBlurSave() {
    if (!currentPrompt) return;
    const text = opens[currentPrompt.id] ?? "";
    startTransition(() => {
      saveOpenAnswer(assessmentId, currentPrompt.id, text).catch(() => setError("Couldn't save that answer — check your connection and try again."));
    });
  }

  function openNext() {
    if (oi < sortedPrompts.length - 1) setOi(oi + 1);
    else if (isQualitative) submit();
    else setStep("review");
  }

  async function submit() {
    setError("");
    try {
      const result = await submitAssessment(assessmentId);
      setNextTask(result.nextTask);
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong sealing this assessment.");
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (step !== "question") return;
      if (e.key >= "1" && e.key <= "5") pick(parseInt(e.key, 10));
      else if (e.key === "ArrowLeft") backQ();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, i, sortedQuestions]);

  const eyebrow = isQualitative ? "Reflection · Requested by your manager" : isSelf ? "Assessment · Self portrait" : type === "peer" ? "Peer review · Anonymous" : "Management assessment";
  const title = isQualitative ? "A word on your year." : isSelf ? "A portrait of your work." : type === "peer" ? `Your view of ${subject.firstName}.` : `${subject.firstName}, through your eyes.`;
  const intro = isQualitative
    ? "Your profile is with management. Before the final release, a couple of open questions — your side of the story, in your own words."
    : isSelf
    ? "Fourteen quiet statements and a couple of open questions. Answer honestly — this is your side of a three-part portrait, and it carries the same weight as the others."
    : type === "peer"
    ? `Your perspective on ${subject.name}. Your name is removed before anyone — including management — reads a word of it.`
    : `Your assessment of ${subject.name} as their manager. It is weighed alongside their self portrait and anonymized peer reviews.`;

  const answeredCount = Object.keys(answers).length;
  const pos = step === "question" ? i : step === "open" ? sortedQuestions.length + oi : sortedQuestions.length + sortedPrompts.length;
  const totalSteps = isQualitative ? sortedPrompts.length : sortedQuestions.length + sortedPrompts.length;
  const pct = Math.round((pos / totalSteps) * 100);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      {step === "intro" && (
        <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
          <button onClick={() => router.push("/dashboard")} style={{ background: "none", border: "none", padding: 0, font: "inherit", fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, cursor: "pointer" }}>
            ← Dashboard
          </button>
          <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)", marginTop: 40 }}>{eyebrow}</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, margin: "15px 0 10px" }}>{title}</h1>
          <p style={{ fontSize: 18, lineHeight: "30px", opacity: 0.7, maxWidth: 560, margin: 0 }}>{intro}</p>
          {type === "peer" && (
            <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: "20px 30px", marginTop: 30, maxWidth: 560 }}>
              <div style={{ fontSize: 14, lineHeight: "22px", opacity: 0.7 }}>Your answers are sealed and anonymized before anyone reads them. {subject.name} will see themes, never names.</div>
            </div>
          )}
          <Button variant="solid" size="md" style={{ marginTop: 40 }} onClick={() => setStep(isQualitative ? "open" : "question")}>Begin</Button>
        </div>
      )}

      {step === "question" && currentQuestion && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>
              Question {String(i + 1).padStart(2, "0")} / {sortedQuestions.length}
            </span>
            <span className="luxury-badge luxury-badge--outline" style={{ opacity: 0.8 }}>
              {competencies.find((c) => c.id === currentQuestion.competencyId)?.fullLabel}
            </span>
          </div>
          <div style={{ height: 2, background: "color-mix(in srgb, var(--hairline) 12%, transparent)", marginTop: 15 }}>
            <div style={{ height: 2, background: "var(--accent)", width: `${pct}%`, transition: "width 280ms var(--ease-luxury)" }} />
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
            {sortedQuestions.map((q, di) => {
              const answered = !!answers[q.id];
              const isCurrent = di === i;
              return (
                <div key={q.id} style={{ height: 2, flex: 1, background: isCurrent ? "var(--accent-secondary)" : answered ? "var(--accent)" : "color-mix(in srgb, var(--hairline) 15%, transparent)", transition: "background 280ms var(--ease-luxury)" }} />
              );
            })}
          </div>
          <div key={currentQuestion.id} style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(26px,4vw,34px)", lineHeight: 1.35, marginTop: 50, minHeight: 120, animation: "fadeUp 360ms var(--ease-luxury) both" }}>
            {statementText}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10, marginTop: 40 }}>
            {[1, 2, 3, 4, 5].map((n) => {
              const selected = answers[currentQuestion.id] === n;
              return (
                <div
                  key={n}
                  role="button"
                  tabIndex={0}
                  onClick={() => pick(n)}
                  style={{
                    border: "0.5px solid color-mix(in srgb, var(--hairline) 25%, transparent)", padding: "18px 6px 14px", textAlign: "center",
                    cursor: "pointer", background: selected ? "var(--accent)" : "transparent", color: selected ? "var(--text-on-accent)" : "var(--text-primary)",
                    transition: "background 180ms var(--ease-luxury), color 180ms var(--ease-luxury), border-color 180ms var(--ease-luxury)",
                  }}
                >
                  <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "30px" }}>{n}</div>
                  <div style={{ fontSize: 10, lineHeight: "14px", letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.7, marginTop: 6 }}>{ANCHORS[n - 1]}</div>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 25, minHeight: 35 }}>
            {i > 0 ? (
              <button onClick={backQ} style={{ background: "none", border: "none", padding: 0, font: "inherit", fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, cursor: "pointer" }}>← Previous</button>
            ) : <span />}
            <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.4 }}>Press 1 – 5</span>
          </div>
        </div>
      )}

      {step === "milestone" && (
        <div style={{ textAlign: "center", padding: "80px 0", animation: "fadeUp 520ms var(--ease-luxury) both" }}>
          <div style={{ width: 60, height: "0.5px", background: "var(--accent)", margin: "0 auto" }} />
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontStyle: "italic", fontSize: "clamp(36px,5vw,48px)", lineHeight: 1.2, marginTop: 30 }}>Halfway there.</div>
          <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.6, maxWidth: 400, margin: "15px auto 0" }}>
            Seven statements remain. Your pace is perfect — keep the honesty.
          </p>
          <div style={{ maxWidth: 300, margin: "20px auto 0" }}>
            <SpiderChart labels={axisLabels} series={[{ name: "So far", color: "var(--accent)", values: byCompetencyAverage(answers, sortedQuestions, competencies) }]} showLegend={false} showValues={false} />
            <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 5 }}>Your portrait — half-drawn.</div>
          </div>
          <Button variant="ghost" size="md" style={{ marginTop: 30 }} onClick={() => { setI(7); setMilestoneShown(true); setStep("question"); }}>Continue</Button>
        </div>
      )}

      {step === "open" && currentPrompt && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>
              Question {String(oi + 1).padStart(2, "0")} / {sortedPrompts.length}
            </span>
            <span className="luxury-badge luxury-badge--outline" style={{ opacity: 0.8 }}>In your words</span>
          </div>
          <div style={{ height: 2, background: "color-mix(in srgb, var(--hairline) 12%, transparent)", marginTop: 15 }}>
            <div style={{ height: 2, background: "var(--accent)", width: `${pct}%`, transition: "width 280ms var(--ease-luxury)" }} />
          </div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(26px,4vw,34px)", lineHeight: 1.35, marginTop: 50 }}>{openPromptText}</div>
          <textarea
            value={opens[currentPrompt.id] ?? ""}
            onChange={(e) => openChange(e.target.value)}
            onBlur={openBlurSave}
            placeholder="Write freely — a sentence or two is plenty."
            style={{ width: "100%", marginTop: 40, background: "transparent", border: "none", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 35%, transparent)", padding: "10px 0 15px", fontSize: 16, lineHeight: "25px", minHeight: 110, resize: "vertical", outline: "none", color: "var(--text-primary)" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 30 }}>
            <button onClick={backQ} style={{ background: "none", border: "none", padding: 0, font: "inherit", fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, cursor: "pointer" }}>← Previous</button>
            <Button variant="ghost" size="md" onClick={() => { openBlurSave(); openNext(); }}>
              {oi === 0 ? "Continue" : isQualitative ? "Seal & submit" : "Review answers"}
            </Button>
          </div>
        </div>
      )}

      {step === "review" && (
        <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
          <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Review</div>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(28px,4vw,36px)", lineHeight: 1.3, margin: "15px 0 10px" }}>Before you seal it.</h2>
          <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.6, margin: 0 }}>A quiet look at your answers. You can still go back.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 30, marginTop: 40, alignItems: "center" }}>
            <div>
              <SpiderChart labels={axisLabels} series={[{ name: "Your answers", color: "var(--accent)", values: byCompetencyAverage(answers, sortedQuestions, competencies) }]} showLegend={false} />
              <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, textAlign: "center", marginTop: 5 }}>The shape you drew.</div>
            </div>
            <div>
              {competencies.map((c) => {
                const val = byCompetencyAverage(answers, sortedQuestions, [c])[0];
                return (
                  <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 20, padding: "15px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
                    <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.65, width: 180, flexShrink: 0 }}>{c.fullLabel}</span>
                    <div style={{ flex: 1, height: 2, background: "color-mix(in srgb, var(--hairline) 12%, transparent)" }}>
                      <div style={{ height: 2, background: "var(--accent-secondary)", width: `${(val / 5) * 100}%` }} />
                    </div>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, lineHeight: "26px", width: 44, textAlign: "right" }}>{val.toFixed(1)}</span>
                  </div>
                );
              })}
            </div>
          </div>
          {sortedPrompts.map((p) => (
            <div key={p.id} style={{ marginTop: 30 }}>
              <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>{isSelf ? p.selfPrompt : (p.otherPromptTemplate ?? p.selfPrompt).replace("{first}", subject.firstName)}</div>
              <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 20, lineHeight: "30px", marginTop: 8 }}>&ldquo;{opens[p.id] || "—"}&rdquo;</div>
            </div>
          ))}
          {error && <div style={{ fontSize: 12, color: "var(--accent)", opacity: 0.8, marginTop: 20 }}>{error}</div>}
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginTop: 50 }}>
            <Button variant="solid" size="md" onClick={submit}>Seal &amp; submit</Button>
            <Button variant="ghost" size="md" onClick={backQ}>Go back</Button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div style={{ textAlign: "center", padding: "60px 0" }}>
          <svg viewBox="0 0 120 120" style={{ width: 110, height: 110, display: "block", margin: "0 auto" }}>
            <circle cx={60} cy={60} r={42} fill="none" stroke="var(--accent)" strokeWidth={1} strokeDasharray={264} style={{ animation: "drawRing 900ms var(--ease-luxury) both" }} />
            <path d="M44 61 l11 11 l22 -26" fill="none" stroke="var(--text-primary)" strokeWidth={1.5} strokeDasharray={60} style={{ animation: "drawCheck 500ms var(--ease-luxury) 700ms both" }} />
          </svg>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(32px,5vw,44px)", lineHeight: 1.25, marginTop: 30 }}>Thank you, {me.firstName}.</div>
          <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.6, maxWidth: 460, margin: "15px auto 0" }}>
            {isQualitative
              ? "Your reflection is attached to your profile for the final review."
              : isSelf
              ? "Your self portrait is sealed — visible only to People & Culture until release day."
              : type === "peer"
              ? `Your review of ${subject.firstName} is sealed and anonymized. Not even management will know it was you.`
              : `Your assessment of ${subject.firstName} is sealed alongside their self portrait and peer reviews.`}
          </p>
          <div style={{ marginTop: 25 }}>
            <span className="luxury-badge luxury-badge--accent">
              {isQualitative ? "Reflection · Complete" : isSelf ? "Self assessment · Complete" : type === "peer" ? "Peer review · Sealed" : "Management assessment · Complete"}
            </span>
          </div>
          <div style={{ display: "flex", gap: 20, justifyContent: "center", flexWrap: "wrap", marginTop: 40 }}>
            {nextTask && (
              <Button variant="solid" size="md" onClick={() => router.push(nextTask.href)}>Next · {nextTask.label}</Button>
            )}
            <Button variant="ghost" size="md" onClick={() => router.push("/dashboard")}>Return to dashboard</Button>
          </div>
        </div>
      )}
    </div>
  );
}
