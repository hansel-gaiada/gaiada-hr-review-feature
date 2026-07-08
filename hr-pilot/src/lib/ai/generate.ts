import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { prisma } from "@/lib/prisma";
import { getActiveCycle, getCompetencies } from "@/lib/data/cycle";
import { getSubjectProfileBundle, getBenchmark, getHistory } from "@/lib/data/profile";
import { resolveAIConfig } from "@/lib/ai/config";
import { fmt } from "@/lib/domain/scoring";

const ANALYSIS_SCHEMA_HINT = `Respond with ONLY a JSON object, no prose outside it, matching exactly this shape:
{"paragraphs": ["...", "..."], "strengths": ["...", "..."], "growths": ["...", "..."], "recommendation": "..."}
- paragraphs: 2 short paragraphs of narrative analysis (2-4 sentences each).
- strengths: 2 short phrases naming a competency and why it stands out, referencing the actual numbers.
- growths: 2 short phrases naming a competency to invest in, referencing the actual numbers.
- recommendation: 1-2 sentences, a concrete people-decision recommendation (promotion / hold / development plan, etc).`;

async function buildPrompt(subjectId: string) {
  const cycle = await getActiveCycle();
  const subject = await prisma.user.findUniqueOrThrow({ where: { id: subjectId } });
  const competencies = await getCompetencies();
  const bundle = await getSubjectProfileBundle(subjectId, cycle.id);
  const benchmark = await getBenchmark(subject.benchmarkKey);
  const history = await getHistory(subjectId);

  if (!bundle.isComplete) {
    throw new Error("This profile isn't complete yet (self, peer, and management assessments must all be submitted).");
  }

  const rows = competencies.map((c, i) => {
    const self = bundle.self ? fmt(bundle.self.values[i]) : "—";
    const peer = bundle.peer ? fmt(bundle.peer.values[i]) : "—";
    const mgmt = bundle.management ? fmt(bundle.management.values[i]) : "—";
    const prof = fmt(bundle.profile![i]);
    const bench = benchmark ? fmt(benchmark[i]) : "—";
    return `- ${c.fullLabel}: self ${self} · peer ${peer} · management ${mgmt} · profile ${prof} · benchmark ${bench}`;
  });

  const openAnswers = await prisma.answerOpen.findMany({
    where: { assessment: { subjectId, cycleId: cycle.id, status: "SUBMITTED", type: { in: ["SELF", "PEER", "MANAGEMENT"] } } },
    include: { prompt: true, assessment: true },
  });
  const openLines = openAnswers.map((a) => `- (${a.assessment.type.toLowerCase()}) ${a.prompt.selfPrompt}: "${a.text}"`);

  const historyLine = history.length ? `Overall score history: ${history.map((h) => `${h.label} ${fmt(h.value)}`).join(" → ")} → ${cycle.label} ${fmt(bundle.overall!)}.` : "";

  return `You are assisting an HR "People & Culture" reviewer at Gaia Digital Agency in drafting a mid-year performance analysis. This is a DRAFT for human review, never the decision itself — write accordingly (analytical, evidence-based, no final verdict beyond a recommendation).

Employee: ${subject.name}, ${subject.roleTitle} (${subject.department}).
Cycle: ${cycle.label}.

Per-competency scores (1-5 scale):
${rows.join("\n")}

${historyLine}

Open-ended answers from self, peer, and management assessments:
${openLines.length ? openLines.join("\n") : "(none provided)"}

${ANALYSIS_SCHEMA_HINT}`;
}

function extractJson(text: string): { paragraphs: string[]; strengths: string[]; growths: string[]; recommendation: string } {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("The model did not return JSON.");
  const parsed = JSON.parse(match[0]);
  if (!Array.isArray(parsed.paragraphs) || !Array.isArray(parsed.strengths) || !Array.isArray(parsed.growths) || typeof parsed.recommendation !== "string") {
    throw new Error("The model's JSON was missing expected fields.");
  }
  return parsed;
}

export async function generateAIAnalysis(subjectId: string, generatedById: string) {
  const config = await resolveAIConfig();
  if (!config) {
    throw new Error("No AI provider is configured. Set ANTHROPIC_API_KEY/OPENAI_API_KEY, or configure one at /hr/settings.");
  }

  const prompt = await buildPrompt(subjectId);
  let raw: string;

  if (config.provider === "ANTHROPIC") {
    const client = new Anthropic({ apiKey: config.apiKey });
    const msg = await client.messages.create({
      model: config.model,
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    });
    const block = msg.content.find((b) => b.type === "text");
    raw = block && block.type === "text" ? block.text : "";
  } else {
    // OpenAI, DeepSeek, local (Ollama/LM Studio/vLLM) and custom hosts all
    // speak the OpenAI chat-completions protocol; they differ only by base URL.
    // Local servers commonly ignore the API key, but the SDK requires a
    // non-empty string, so pass a harmless placeholder when none is set.
    const client = new OpenAI({
      apiKey: config.apiKey || "not-required",
      baseURL: config.baseUrl,
    });
    const completion = await client.chat.completions.create({
      model: config.model,
      messages: [{ role: "user", content: prompt }],
    });
    raw = completion.choices[0]?.message?.content ?? "";
  }

  const parsed = extractJson(raw);
  const cycle = await getActiveCycle();

  return prisma.aIAnalysis.create({
    data: {
      userId: subjectId,
      cycleId: cycle.id,
      provider: config.provider,
      model: config.model,
      paragraphs: parsed.paragraphs,
      strengths: parsed.strengths,
      growths: parsed.growths,
      recommendation: parsed.recommendation,
      generatedById,
    },
  });
}
