import Link from "next/link";
import { requireHR } from "@/lib/session";
import { getFramework, activeCycleHasSubmissions } from "@/lib/data/questionnaire";
import { QuestionnaireEditor } from "./QuestionnaireEditor";

export default async function QuestionnairePage() {
  await requireHR();
  const [framework, hasSubmissions] = await Promise.all([getFramework(), activeCycleHasSubmissions()]);

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <Link href="/hr" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>← The review room</Link>
      <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(28px,4vw,36px)", lineHeight: 1.3, margin: "20px 0 10px" }}>The questionnaire.</h1>
      <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.65, maxWidth: 620, margin: 0 }}>
        Shape the competencies and statements every assessment is built from — edit them here, or manage the whole set in bulk with CSV. Changes apply to new submissions in the active cycle.
      </p>
      <QuestionnaireEditor framework={framework} hasSubmissions={hasSubmissions} />
    </div>
  );
}
