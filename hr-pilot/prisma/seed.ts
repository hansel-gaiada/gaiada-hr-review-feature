import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import {
  ANCHORS, COMPETENCIES, QUESTIONS, OPEN_QUESTIONS, REFLECTION_QUESTIONS,
  CYCLE_LABEL, HISTORICAL_CYCLES, PEOPLE, STAFF, PEER_REVIEWS, OPEN_PEER_TASKS, MANAGEMENT_REVIEWS,
  SELF_REVIEWS, SCORES, BENCHMARKS, OPEN_TEXT, AI_TEXT, RELEASE_STAGE, DEMO_PASSWORD,
} from "./content.ts";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Deterministic per-question demo answer derived from a competency-level
// target average, mirroring how the original prototype fabricated raw
// answer rows for display. `seed` differentiates assessors so the same
// target doesn't produce identical raw answers for every reviewer.
function deriveAnswer(target: number, questionIndex: number, seed: number) {
  const jitter = (((questionIndex * 7 + seed * 13) % 3) - 1) * 0.5;
  return Math.max(1, Math.min(5, Math.round(target + jitter)));
}

async function main() {
  console.log("Seeding Gaiada HR pilot demo data...");

  const org = await prisma.organization.upsert({
    where: { id: "gaiada" },
    update: {},
    create: { id: "gaiada", name: "Gaia Digital Agency (Gaiada)" },
  });

  // ---- Competency framework & question bank ----
  const competencyRows = await Promise.all(
    COMPETENCIES.map((c, i) =>
      prisma.competency.upsert({
        where: { organizationId_key: { organizationId: org.id, key: c.key } },
        update: { fullLabel: c.fullLabel, order: i },
        create: { organizationId: org.id, key: c.key, fullLabel: c.fullLabel, order: i },
      })
    )
  );
  const competencyIdByIndex = competencyRows.map((c) => c.id);

  const questionRows = await Promise.all(
    QUESTIONS.map((q, i) =>
      prisma.question.upsert({
        where: { competencyId_order: { competencyId: competencyIdByIndex[q.c], order: i } },
        update: { selfText: q.self, otherText: q.other },
        create: { competencyId: competencyIdByIndex[q.c], order: i, selfText: q.self, otherText: q.other },
      })
    )
  );

  const assessmentPrompts = await Promise.all(
    OPEN_QUESTIONS.map((q, i) =>
      prisma.openQuestionPrompt.upsert({
        where: { kind_order: { kind: "ASSESSMENT", order: i } },
        update: { selfPrompt: q.self, otherPromptTemplate: q.otherTemplate },
        create: { kind: "ASSESSMENT", order: i, selfPrompt: q.self, otherPromptTemplate: q.otherTemplate },
      })
    )
  );
  const reflectionPrompts = await Promise.all(
    REFLECTION_QUESTIONS.map((prompt, i) =>
      prisma.openQuestionPrompt.upsert({
        where: { kind_order: { kind: "REFLECTION", order: i } },
        update: { selfPrompt: prompt },
        create: { kind: "REFLECTION", order: i, selfPrompt: prompt, otherPromptTemplate: null },
      })
    )
  );

  // ---- Benchmarks ----
  for (const [key, values] of Object.entries(BENCHMARKS)) {
    await Promise.all(
      values.map((value, i) =>
        prisma.benchmark.upsert({
          where: { benchmarkKey_competencyId: { benchmarkKey: key, competencyId: competencyIdByIndex[i] } },
          update: { value },
          create: { benchmarkKey: key, competencyId: competencyIdByIndex[i], value },
        })
      )
    );
  }

  // ---- People ----
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const userIdByKey: Record<string, string> = {};
  // create managers first (gm, pm) before their reports
  const order: (keyof typeof PEOPLE)[] = ["gm", "ai", "pm", "web", "cre", "seo", "smo", "hr"];
  for (const key of order) {
    const p = PEOPLE[key];
    const managerId = p.managerKey ? userIdByKey[p.managerKey] : undefined;
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {
        name: p.name, firstName: p.first, roleTitle: p.roleTitle, department: p.department,
        systemRole: p.systemRole, benchmarkKey: p.benchmarkKey ?? null, managerId: managerId ?? null,
      },
      create: {
        organizationId: org.id, email: p.email, passwordHash, name: p.name, firstName: p.first,
        roleTitle: p.roleTitle, department: p.department, systemRole: p.systemRole,
        benchmarkKey: p.benchmarkKey ?? null, managerId: managerId ?? null,
      },
    });
    userIdByKey[key] = user.id;
  }

  // ---- Cycle ----
  const cycle = await prisma.assessmentCycle.upsert({
    where: { organizationId_label: { organizationId: org.id, label: CYCLE_LABEL } },
    update: { isActive: true, order: HISTORICAL_CYCLES.length },
    create: { organizationId: org.id, label: CYCLE_LABEL, isActive: true, order: HISTORICAL_CYCLES.length },
  });

  // ---- Historical trend snapshots ----
  for (const key of STAFF) {
    const history = SCORES[key]?.history ?? [];
    // The last history entry is this (current) cycle's overall, which is
    // computed live from submitted assessments rather than snapshotted.
    for (let i = 0; i < Math.min(history.length, HISTORICAL_CYCLES.length); i++) {
      await prisma.cycleSnapshot.upsert({
        where: { userId_label: { userId: userIdByKey[key], label: HISTORICAL_CYCLES[i] } },
        update: { overallScore: history[i], order: i },
        create: { userId: userIdByKey[key], label: HISTORICAL_CYCLES[i], order: i, overallScore: history[i] },
      });
    }
  }

  // ---- Assessments: self ----
  async function submitAssessment(
    type: "SELF" | "PEER" | "MANAGEMENT",
    assessorKey: string,
    subjectKey: string,
    targetProfile: number[],
    seed: number,
    openAnswers?: [string, string]
  ) {
    const assessment = await prisma.assessment.upsert({
      where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type, assessorId: userIdByKey[assessorKey], subjectId: userIdByKey[subjectKey] } },
      update: { status: "SUBMITTED", submittedAt: new Date() },
      create: { cycleId: cycle.id, type, assessorId: userIdByKey[assessorKey], subjectId: userIdByKey[subjectKey], status: "SUBMITTED", submittedAt: new Date() },
    });
    for (const q of questionRows) {
      const compIndex = COMPETENCIES.findIndex((_, i) => competencyIdByIndex[i] === q.competencyId);
      const value = deriveAnswer(targetProfile[compIndex], q.order, seed);
      await prisma.answerScale.upsert({
        where: { assessmentId_questionId: { assessmentId: assessment.id, questionId: q.id } },
        update: { value },
        create: { assessmentId: assessment.id, questionId: q.id, value },
      });
    }
    if (openAnswers) {
      for (let i = 0; i < assessmentPrompts.length; i++) {
        await prisma.answerOpen.upsert({
          where: { assessmentId_promptId: { assessmentId: assessment.id, promptId: assessmentPrompts[i].id } },
          update: { text: openAnswers[i] },
          create: { assessmentId: assessment.id, promptId: assessmentPrompts[i].id, text: openAnswers[i] },
        });
      }
    }
    return assessment;
  }

  for (const key of SELF_REVIEWS) {
    const sc = SCORES[key];
    const target = sc?.self ?? COMPETENCIES.map(() => 3.5);
    const opens = OPEN_TEXT[key]?.self;
    await submitAssessment("SELF", key, key, target, 1, opens);
  }

  for (const { assessor, subject } of PEER_REVIEWS) {
    const sc = SCORES[subject];
    if (!sc?.peer) continue;
    const opens = OPEN_TEXT[subject]?.[assessor];
    await submitAssessment("PEER", assessor, subject, sc.peer, 10 + STAFF.indexOf(assessor), opens);
  }

  for (const subject of MANAGEMENT_REVIEWS) {
    const sc = SCORES[subject];
    if (!sc?.mgmt) continue;
    const opens = OPEN_TEXT[subject]?.pm;
    await submitAssessment("MANAGEMENT", "pm", subject, sc.mgmt, 5, opens);
  }

  // ---- Open (assigned, not yet started) peer review tasks ----
  for (const { assessor, subject } of OPEN_PEER_TASKS) {
    await prisma.assessment.upsert({
      where: { cycleId_type_assessorId_subjectId: { cycleId: cycle.id, type: "PEER", assessorId: userIdByKey[assessor], subjectId: userIdByKey[subject] } },
      update: {},
      create: { cycleId: cycle.id, type: "PEER", assessorId: userIdByKey[assessor], subjectId: userIdByKey[subject], status: "IN_PROGRESS" },
    });
  }

  // ---- Release stages ----
  for (const key of STAFF) {
    const stage = RELEASE_STAGE[key] ?? 0;
    await prisma.profileRelease.upsert({
      where: { userId_cycleId: { userId: userIdByKey[key], cycleId: cycle.id } },
      update: { stage },
      create: { userId: userIdByKey[key], cycleId: cycle.id, stage },
    });
  }

  // ---- AI analysis seed drafts ----
  for (const [key, ai] of Object.entries(AI_TEXT)) {
    await prisma.aIAnalysis.create({
      data: {
        userId: userIdByKey[key], cycleId: cycle.id, provider: "ANTHROPIC", model: "seed-fixture",
        paragraphs: ai.paragraphs, strengths: ai.strengths, growths: ai.growths, recommendation: ai.recommendation,
      },
    });
  }

  console.log("\nSeed complete. Demo sign-in credentials (password is the same for everyone):\n");
  for (const key of order) {
    console.log(`  ${PEOPLE[key].email.padEnd(28)} ${PEOPLE[key].roleTitle}`);
  }
  console.log(`\n  password: ${DEMO_PASSWORD}\n`);
  console.log(`Anchors: ${ANCHORS.join(" / ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
