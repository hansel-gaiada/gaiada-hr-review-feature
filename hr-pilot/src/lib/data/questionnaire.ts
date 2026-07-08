import { prisma } from "@/lib/prisma";
import { getActiveCycle } from "@/lib/data/cycle";
import { toCsv, parseCsv } from "@/lib/csv";

// One row per scale question, carrying its competency's key/label/order so the
// file is human-editable in a spreadsheet (group rows by competency). Open
// prompts are edited in the UI only — there are just a couple and they don't
// belong to a competency.
export const QUESTION_CSV_HEADER = [
  "competency_key",
  "competency_label",
  "competency_order",
  "question_order",
  "self_text",
  "other_text",
] as const;

export type QuestionnaireFramework = {
  competencies: {
    id: string;
    key: string;
    fullLabel: string;
    order: number;
    questions: { id: string; order: number; selfText: string; otherText: string }[];
  }[];
  openPrompts: { id: string; kind: "ASSESSMENT" | "REFLECTION"; order: number; selfPrompt: string; otherPromptTemplate: string | null }[];
};

export async function getFramework(): Promise<QuestionnaireFramework> {
  const org = await prisma.organization.findFirstOrThrow();
  const competencies = await prisma.competency.findMany({
    where: { organizationId: org.id },
    orderBy: { order: "asc" },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  const openPrompts = await prisma.openQuestionPrompt.findMany({ orderBy: [{ kind: "asc" }, { order: "asc" }] });
  return {
    competencies: competencies.map((c) => ({
      id: c.id,
      key: c.key,
      fullLabel: c.fullLabel,
      order: c.order,
      questions: c.questions.map((q) => ({ id: q.id, order: q.order, selfText: q.selfText, otherText: q.otherText })),
    })),
    openPrompts: openPrompts.map((p) => ({ id: p.id, kind: p.kind, order: p.order, selfPrompt: p.selfPrompt, otherPromptTemplate: p.otherPromptTemplate })),
  };
}

export async function frameworkToCsv(): Promise<string> {
  const fw = await getFramework();
  const rows: (string | number)[][] = [[...QUESTION_CSV_HEADER]];
  for (const c of fw.competencies) {
    if (c.questions.length === 0) {
      rows.push([c.key, c.fullLabel, c.order, "", "", ""]);
    }
    for (const q of c.questions) {
      rows.push([c.key, c.fullLabel, c.order, q.order, q.selfText, q.otherText]);
    }
  }
  return toCsv(rows);
}

/** Whether the active cycle already has submitted scale answers — if so, a
 *  destructive "replace all" would orphan/renumber answers and corrupt scoring. */
export async function activeCycleHasSubmissions(): Promise<boolean> {
  const cycle = await getActiveCycle();
  const count = await prisma.answerScale.count({
    where: { assessment: { cycleId: cycle.id, status: "SUBMITTED" } },
  });
  return count > 0;
}

export type ParsedQuestionRow = {
  competencyKey: string;
  competencyLabel: string;
  competencyOrder: number;
  questionOrder: number | null;
  selfText: string;
  otherText: string;
};

export type CsvParseResult =
  | { ok: true; rows: ParsedQuestionRow[]; competencyCount: number; questionCount: number }
  | { ok: false; error: string };

export function parseQuestionnaireCsv(text: string): CsvParseResult {
  const table = parseCsv(text);
  if (table.length === 0) return { ok: false, error: "The file is empty." };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const expected = QUESTION_CSV_HEADER.map((h) => h.toLowerCase());
  const missing = expected.filter((h) => !header.includes(h));
  if (missing.length) {
    return { ok: false, error: `Missing column(s): ${missing.join(", ")}. Download the template to see the expected format.` };
  }
  const idx = Object.fromEntries(expected.map((h) => [h, header.indexOf(h)]));

  const rows: ParsedQuestionRow[] = [];
  const compKeys = new Set<string>();
  for (let r = 1; r < table.length; r++) {
    const cells = table[r];
    const competencyKey = (cells[idx["competency_key"]] ?? "").trim();
    if (!competencyKey) return { ok: false, error: `Row ${r + 1}: competency_key is required.` };
    const competencyLabel = (cells[idx["competency_label"]] ?? "").trim() || competencyKey;
    const competencyOrder = Number((cells[idx["competency_order"]] ?? "").trim());
    if (!Number.isFinite(competencyOrder)) return { ok: false, error: `Row ${r + 1}: competency_order must be a number.` };

    const qOrderRaw = (cells[idx["question_order"]] ?? "").trim();
    const selfText = (cells[idx["self_text"]] ?? "").trim();
    const otherText = (cells[idx["other_text"]] ?? "").trim();

    compKeys.add(competencyKey);

    // A row with no question_order and no text is a competency-only row.
    if (!qOrderRaw && !selfText && !otherText) {
      rows.push({ competencyKey, competencyLabel, competencyOrder, questionOrder: null, selfText: "", otherText: "" });
      continue;
    }
    const questionOrder = Number(qOrderRaw);
    if (!Number.isFinite(questionOrder)) return { ok: false, error: `Row ${r + 1}: question_order must be a number.` };
    if (!selfText || !otherText) {
      return { ok: false, error: `Row ${r + 1}: both self_text and other_text are required for a question.` };
    }
    rows.push({ competencyKey, competencyLabel, competencyOrder, questionOrder, selfText, otherText });
  }

  const questionCount = rows.filter((r) => r.questionOrder != null).length;
  if (questionCount === 0) return { ok: false, error: "No questions found in the file." };
  return { ok: true, rows, competencyCount: compKeys.size, questionCount };
}

/**
 * Import parsed rows. In `replaceAll` mode the entire framework is rebuilt
 * (blocked when the active cycle already has submissions). Otherwise rows are
 * upserted: competencies by key, questions by (competency, order).
 */
export async function importFramework(rows: ParsedQuestionRow[], replaceAll: boolean): Promise<{ competencies: number; questions: number }> {
  const org = await prisma.organization.findFirstOrThrow();

  if (replaceAll) {
    if (await activeCycleHasSubmissions()) {
      throw new Error("Cannot replace the framework: the active cycle already has submitted assessments. Edit or append instead.");
    }
  }

  // Group rows by competency.
  const byComp = new Map<string, { label: string; order: number; questions: ParsedQuestionRow[] }>();
  for (const row of rows) {
    if (!byComp.has(row.competencyKey)) {
      byComp.set(row.competencyKey, { label: row.competencyLabel, order: row.competencyOrder, questions: [] });
    }
    const entry = byComp.get(row.competencyKey)!;
    entry.label = row.competencyLabel;
    entry.order = row.competencyOrder;
    if (row.questionOrder != null) entry.questions.push(row);
  }

  let competencies = 0;
  let questions = 0;

  await prisma.$transaction(async (tx) => {
    if (replaceAll) {
      // Safe because we've verified there are no submitted answers.
      await tx.answerScale.deleteMany({ where: { question: { competency: { organizationId: org.id } } } });
      await tx.question.deleteMany({ where: { competency: { organizationId: org.id } } });
      await tx.competency.deleteMany({ where: { organizationId: org.id } });
    }

    for (const [key, entry] of byComp) {
      const competency = await tx.competency.upsert({
        where: { organizationId_key: { organizationId: org.id, key } },
        update: { fullLabel: entry.label, order: entry.order },
        create: { organizationId: org.id, key, fullLabel: entry.label, order: entry.order },
      });
      competencies++;
      for (const q of entry.questions) {
        await tx.question.upsert({
          where: { competencyId_order: { competencyId: competency.id, order: q.questionOrder! } },
          update: { selfText: q.selfText, otherText: q.otherText },
          create: { competencyId: competency.id, order: q.questionOrder!, selfText: q.selfText, otherText: q.otherText },
        });
        questions++;
      }
    }
  });

  return { competencies, questions };
}
