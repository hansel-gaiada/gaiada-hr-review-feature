import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getAuthorizedAssessment, type AssessmentTypeParam } from "@/lib/data/assessment";
import { getCompetencies, getQuestions, getAssessmentPrompts, getReflectionPrompts } from "@/lib/data/cycle";
import { QuizClient } from "./QuizClient";

const VALID_TYPES: AssessmentTypeParam[] = ["self", "peer", "management", "qualitative"];

export default async function AssessmentPage({
  params,
}: {
  params: Promise<{ type: string; targetId: string }>;
}) {
  const { type, targetId } = await params;
  if (!VALID_TYPES.includes(type as AssessmentTypeParam)) notFound();
  const typeParam = type as AssessmentTypeParam;

  const user = await requireStaff();
  const assessment = await getAuthorizedAssessment(user.id, typeParam, targetId);
  if (!assessment) redirect("/dashboard");
  // Note: intentionally NOT redirecting when already SUBMITTED. A server
  // action call (like submitAssessment) triggers Next to re-render this
  // page's server component too; redirecting here would yank the user back
  // to the dashboard before the client-side "done" celebration ever shows.
  // The real enforcement against editing a sealed assessment lives in
  // quiz-actions.ts's assertOwnAssessment, not this page.

  const subject = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
  const competencies = await getCompetencies();
  const isQualitative = typeParam === "qualitative";

  const questions = isQualitative ? [] : await getQuestions();
  const prompts = isQualitative ? await getReflectionPrompts() : await getAssessmentPrompts();

  const initialAnswers: Record<string, number> = {};
  for (const a of assessment.scaleAnswers) initialAnswers[a.questionId] = a.value;
  const initialOpens: Record<string, string> = {};
  for (const a of assessment.openAnswers) initialOpens[a.promptId] = a.text;

  return (
    <QuizClient
      assessmentId={assessment.id}
      type={typeParam}
      subject={{ id: subject.id, firstName: subject.firstName, name: subject.name, roleTitle: subject.roleTitle }}
      me={{ firstName: user.firstName, name: user.name! }}
      competencies={competencies.map((c) => ({ id: c.id, key: c.key, fullLabel: c.fullLabel }))}
      questions={questions.map((q) => ({
        id: q.id,
        order: q.order,
        competencyId: q.competencyId,
        selfText: q.selfText,
        otherText: q.otherText,
      }))}
      prompts={prompts.map((p) => ({ id: p.id, order: p.order, selfPrompt: p.selfPrompt, otherPromptTemplate: p.otherPromptTemplate }))}
      initialAnswers={initialAnswers}
      initialOpens={initialOpens}
      alreadySubmitted={assessment.status === "SUBMITTED"}
    />
  );
}
