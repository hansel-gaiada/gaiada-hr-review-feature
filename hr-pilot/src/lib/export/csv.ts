import { toCsv } from "@/lib/csv";
import type { ExportPayload } from "@/lib/export/payload";

// A results CSV is a set of labelled sections separated by blank lines — a
// common, spreadsheet-friendly convention for multi-shape report exports.
// Bundle exports prepend an "Employee" column and stack every person's sections.

function personBlock(p: ExportPayload, includePerson: boolean): (string | number)[][] {
  const rows: (string | number)[][] = [];
  const lead = includePerson ? [p.subject.name] : [];
  const leadHdr = includePerson ? ["Employee"] : [];

  rows.push([...leadHdr, "Report", `${p.subject.name} — ${p.subject.roleTitle}, ${p.subject.department}`]);
  rows.push([...lead, "Cycle", p.cycleLabel]);
  rows.push([...lead, "Status", p.stageLabel]);
  rows.push([...lead, "Overall (of 5.0)", p.overall]);
  if (p.delta) rows.push([...lead, "Change", p.delta]);
  rows.push([]);

  if (p.sections.clean) {
    if (p.aggregateOnly) {
      rows.push([...leadHdr, "Competency", "Profile", "Benchmark"]);
      p.sections.clean.rows.forEach((r) => rows.push([...lead, r.competency, r.profile, r.benchmark]));
    } else {
      rows.push([...leadHdr, "Competency", "Self", "Peer", "Mgmt", "Profile", "Benchmark", "Gap"]);
      p.sections.clean.rows.forEach((r) => rows.push([...lead, r.competency, r.self, r.peer, r.mgmt, r.profile, r.benchmark, r.gap]));
    }
    rows.push([]);
  }

  if (p.history.length) {
    rows.push([...leadHdr, "Growth — cycle", "Overall"]);
    p.history.forEach((h) => rows.push([...lead, h.label, h.value.toFixed(1)]));
    rows.push([]);
  }

  if (p.sections.extraction) {
    rows.push([...leadHdr, `Extraction (${p.sections.extraction.note})`]);
    rows.push([...leadHdr, "Assessor", "Statement", "Score", "Anchor"]);
    for (const a of p.sections.extraction.assessors) {
      a.rows.forEach((r) => rows.push([...lead, a.label, r.question, r.value ?? "—", r.anchor]));
      a.opens.forEach((o) => rows.push([...lead, a.label, o.prompt, o.text, ""]));
    }
    rows.push([]);
  }

  if (p.sections.ai !== undefined) {
    rows.push([...leadHdr, "AI analysis"]);
    if (p.sections.ai) {
      rows.push([...lead, "Provider", `${p.sections.ai.provider} (${p.sections.ai.model})`]);
      p.sections.ai.paragraphs.forEach((para, i) => rows.push([...lead, `Narrative ${i + 1}`, para]));
      p.sections.ai.strengths.forEach((s) => rows.push([...lead, "Strength", s]));
      p.sections.ai.growths.forEach((g) => rows.push([...lead, "Growth area", g]));
      rows.push([...lead, "Recommendation", p.sections.ai.recommendation]);
    } else {
      rows.push([...lead, "AI analysis", "Not generated for this cycle."]);
    }
    rows.push([]);
  }

  if (p.sections.reflection !== undefined) {
    rows.push([...leadHdr, "Employee reflection"]);
    if (p.sections.reflection) {
      p.sections.reflection.forEach((r) => rows.push([...lead, r.prompt, r.text]));
    } else {
      rows.push([...lead, "Reflection", "None submitted."]);
    }
    rows.push([]);
  }

  return rows;
}

export function payloadToCsv(payload: ExportPayload): string {
  return toCsv(personBlock(payload, false));
}

export function bundleToCsv(payloads: ExportPayload[]): string {
  const rows: (string | number)[][] = [];
  payloads.forEach((p, i) => {
    if (i > 0) rows.push([], ["———"], []);
    personBlock(p, true).forEach((r) => rows.push(r));
  });
  return toCsv(rows);
}
