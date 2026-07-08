import path from "node:path";
import fs from "node:fs";
import PDFDocument from "pdfkit";
import type { ExportPayload } from "@/lib/export/payload";

// Brand palette (from the design system tokens). PDFs render on white for
// clean printing, with ink text and bronze accents.
const INK = "#1A1916";
const BRONZE = "#6E5A43";
const CHAMPAGNE = "#A39174";
const MUTE = "#6b6862";
const HAIR = "#d9d5cc";

const MARGIN = 54;

// Register the brand fonts if the files are present; otherwise fall back to
// PDFKit's built-ins so export never hard-fails on a missing asset.
type Fonts = { display: string; displayBold: string; body: string; bodyBold: string };
function registerFonts(doc: PDFKit.PDFDocument): Fonts {
  const dir = path.join(process.cwd(), "public", "fonts");
  const fonts: Fonts = { display: "Times-Roman", displayBold: "Times-Bold", body: "Helvetica", bodyBold: "Helvetica-Bold" };
  const tryReg = (name: string, file: string, fallback: string) => {
    try {
      const full = path.join(dir, file);
      if (fs.existsSync(full)) {
        doc.registerFont(name, full);
        return name;
      }
    } catch {
      /* fall through to built-in */
    }
    return fallback;
  };
  fonts.displayBold = tryReg("CormorantBold", "CormorantGaramond-Bold.ttf", "Times-Bold");
  fonts.display = tryReg("CormorantReg", "CormorantGaramond-Regular.ttf", "Times-Roman");
  fonts.body = tryReg("InterReg", "Inter-Regular.woff", "Helvetica");
  fonts.bodyBold = tryReg("InterBold", "Inter-Bold.woff", "Helvetica-Bold");
  return fonts;
}

function eyebrow(doc: PDFKit.PDFDocument, f: Fonts, text: string) {
  doc.font(f.body).fontSize(8).fillColor(BRONZE).text(text.toUpperCase(), { characterSpacing: 1.5 });
  doc.moveDown(0.3);
}

function sectionTitle(doc: PDFKit.PDFDocument, f: Fonts, text: string) {
  ensureSpace(doc, 60);
  doc.moveDown(0.8);
  doc.font(f.bodyBold).fontSize(9).fillColor(BRONZE).text(text.toUpperCase(), { characterSpacing: 1.2 });
  const y = doc.y + 3;
  doc.moveTo(MARGIN, y).lineTo(doc.page.width - MARGIN, y).lineWidth(0.5).strokeColor(HAIR).stroke();
  doc.moveDown(0.7);
  doc.fillColor(INK);
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed > doc.page.height - MARGIN) doc.addPage();
}

// Compact radar drawn as vector — profile polygon + dashed benchmark.
function drawRadar(doc: PDFKit.PDFDocument, f: Fonts, payload: ExportPayload, cx: number, cy: number, r: number) {
  const labels = payload.axisLabels;
  const n = Math.max(labels.length, 3);
  const max = 5;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const rr = (r * v) / max;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const;
  };
  // rings
  for (let k = 1; k <= max; k++) {
    doc.save().lineWidth(0.3).strokeColor(HAIR);
    labels.forEach((_, i) => {
      const [x, y] = pt(i, k);
      if (i === 0) doc.moveTo(x, y);
      else doc.lineTo(x, y);
    });
    doc.closePath().stroke().restore();
  }
  // axes
  labels.forEach((_, i) => {
    const [x, y] = pt(i, max);
    doc.save().moveTo(cx, cy).lineTo(x, y).lineWidth(0.3).strokeColor(HAIR).stroke().restore();
  });
  // benchmark (dashed)
  if (payload.benchmark) {
    doc.save().lineWidth(0.8).strokeColor(MUTE).dash(2, { space: 2 });
    payload.benchmark.forEach((v, i) => {
      const [x, y] = pt(i, v);
      if (i === 0) doc.moveTo(x, y);
      else doc.lineTo(x, y);
    });
    doc.closePath().stroke().undash().restore();
  }
  // profile polygon
  doc.save().lineWidth(1.2).strokeColor(BRONZE).fillColor(BRONZE).fillOpacity(0.12);
  payload.profileValues.forEach((v, i) => {
    const [x, y] = pt(i, v);
    if (i === 0) doc.moveTo(x, y);
    else doc.lineTo(x, y);
  });
  doc.closePath().fillAndStroke(BRONZE, BRONZE).restore();
  doc.fillOpacity(1);
  // labels
  doc.font(f.body).fontSize(6).fillColor(MUTE);
  labels.forEach((label, i) => {
    const [x, y] = pt(i, max + 0.5);
    doc.text(label, x - 20, y - 4, { width: 40, align: "center" });
  });
  doc.fillColor(INK);
}

function renderPerson(doc: PDFKit.PDFDocument, f: Fonts, p: ExportPayload) {
  eyebrow(doc, f, "Gaiada · People & Performance");
  doc.font(f.displayBold).fontSize(26).fillColor(INK).text(p.subject.name);
  doc.font(f.body).fontSize(10).fillColor(MUTE).text(`${p.subject.roleTitle} · ${p.subject.department} · ${p.cycleLabel} · ${p.stageLabel}`);
  doc.moveDown(0.6);

  // overall + radar row
  const topY = doc.y;
  doc.font(f.displayBold).fontSize(40).fillColor(INK).text(p.overall, MARGIN, topY, { continued: false });
  doc.font(f.body).fontSize(8).fillColor(MUTE).text("OVERALL · OF 5.0", MARGIN, doc.y, { characterSpacing: 1 });
  if (p.delta) doc.font(f.body).fontSize(9).fillColor(BRONZE).text(p.delta, MARGIN, doc.y + 2);
  if (!p.aggregateOnly || p.sections.clean) {
    drawRadar(doc, f, p, doc.page.width - MARGIN - 70, topY + 55, 55);
  }
  doc.y = Math.max(doc.y, topY + 130);
  doc.fillColor(INK);

  // clean table
  if (p.sections.clean) {
    sectionTitle(doc, f, p.aggregateOnly ? "Profile summary" : "Scores by competency");
    if (p.aggregateOnly) {
      cleanTable(doc, f, ["Competency", "Profile", "Benchmark"], p.sections.clean.rows.map((r) => [r.competency, r.profile, r.benchmark]), [0.55, 0.22, 0.23]);
    } else {
      cleanTable(
        doc, f,
        ["Competency", "Self", "Peer", "Mgmt", "Profile", "Bench", "Δ"],
        p.sections.clean.rows.map((r) => [r.competency, r.self, r.peer, r.mgmt, r.profile, r.benchmark, r.gap]),
        [0.34, 0.11, 0.11, 0.11, 0.12, 0.12, 0.09]
      );
    }
  }

  // extraction
  if (p.sections.extraction) {
    sectionTitle(doc, f, `Extraction — ${p.sections.extraction.note}`);
    for (const a of p.sections.extraction.assessors) {
      ensureSpace(doc, 40);
      doc.font(f.bodyBold).fontSize(10).fillColor(INK).text(a.label);
      doc.moveDown(0.2);
      doc.font(f.body).fontSize(8.5).fillColor(INK);
      a.rows.forEach((r) => {
        ensureSpace(doc, 16);
        const line = `${r.value ?? "—"}  ${r.anchor.padEnd(10)}  ${r.question}`;
        doc.fillColor(MUTE).text(line, { width: doc.page.width - MARGIN * 2 });
      });
      a.opens.forEach((o) => {
        ensureSpace(doc, 24);
        doc.font(f.body).fontSize(8).fillColor(MUTE).text(o.prompt);
        doc.font(f.display).fontSize(9.5).fillColor(INK).text(`“${o.text}”`);
      });
      doc.moveDown(0.5);
    }
  }

  // ai
  if (p.sections.ai !== undefined) {
    sectionTitle(doc, f, "AI analysis · draft for human review");
    if (p.sections.ai) {
      doc.font(f.body).fontSize(9.5).fillColor(INK);
      p.sections.ai.paragraphs.forEach((para) => {
        ensureSpace(doc, 40);
        doc.text(para, { width: doc.page.width - MARGIN * 2, lineGap: 2 });
        doc.moveDown(0.5);
      });
      ensureSpace(doc, 60);
      doc.font(f.bodyBold).fontSize(8).fillColor(BRONZE).text("WHERE THEY SHINE", { characterSpacing: 1 });
      doc.font(f.body).fontSize(9).fillColor(INK);
      p.sections.ai.strengths.forEach((s) => doc.text(`· ${s}`));
      doc.moveDown(0.3);
      doc.font(f.bodyBold).fontSize(8).fillColor(BRONZE).text("WHERE TO INVEST", { characterSpacing: 1 });
      doc.font(f.body).fontSize(9).fillColor(INK);
      p.sections.ai.growths.forEach((s) => doc.text(`· ${s}`));
      doc.moveDown(0.4);
      ensureSpace(doc, 50);
      doc.font(f.bodyBold).fontSize(8).fillColor(BRONZE).text("RECOMMENDATION", { characterSpacing: 1 });
      doc.font(f.display).fontSize(13).fillColor(INK).text(p.sections.ai.recommendation, { width: doc.page.width - MARGIN * 2 });
      doc.font(f.body).fontSize(7.5).fillColor(MUTE).text(`Generated via ${p.sections.ai.provider} (${p.sections.ai.model}).`);
    } else {
      doc.font(f.body).fontSize(9.5).fillColor(MUTE).text("No analysis generated for this cycle.");
    }
  }

  // reflection
  if (p.sections.reflection !== undefined) {
    sectionTitle(doc, f, "Employee reflection");
    if (p.sections.reflection) {
      p.sections.reflection.forEach((r) => {
        ensureSpace(doc, 30);
        doc.font(f.body).fontSize(8).fillColor(MUTE).text(r.prompt);
        doc.font(f.display).fontSize(11).fillColor(INK).text(`“${r.text}”`, { width: doc.page.width - MARGIN * 2 });
        doc.moveDown(0.4);
      });
    } else {
      doc.font(f.body).fontSize(9.5).fillColor(MUTE).text("None submitted.");
    }
  }
}

function cleanTable(doc: PDFKit.PDFDocument, f: Fonts, headers: string[], rows: string[][], widths: number[]) {
  const tableW = doc.page.width - MARGIN * 2;
  const cols = widths.map((w) => w * tableW);
  const x0 = MARGIN;
  const drawRow = (cells: string[], bold: boolean, color: string) => {
    ensureSpace(doc, 18);
    const y = doc.y;
    doc.font(bold ? f.bodyBold : f.body).fontSize(bold ? 7.5 : 9).fillColor(color);
    let x = x0;
    cells.forEach((cell, i) => {
      doc.text(cell, x + 2, y, { width: cols[i] - 4, align: i === 0 ? "left" : "right", lineBreak: false });
      x += cols[i];
    });
    doc.y = y + (bold ? 14 : 16);
  };
  drawRow(headers.map((h) => h.toUpperCase()), true, MUTE);
  doc.moveTo(x0, doc.y - 2).lineTo(x0 + tableW, doc.y - 2).lineWidth(0.5).strokeColor(HAIR).stroke();
  rows.forEach((r) => drawRow(r, false, INK));
}

async function renderToBuffer(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      build(doc);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

export function payloadToPdf(payload: ExportPayload): Promise<Buffer> {
  return renderToBuffer((doc) => {
    const f = registerFonts(doc);
    renderPerson(doc, f, payload);
  });
}

export function bundleToPdf(payloads: ExportPayload[]): Promise<Buffer> {
  return renderToBuffer((doc) => {
    const f = registerFonts(doc);
    payloads.forEach((p, i) => {
      if (i > 0) doc.addPage();
      renderPerson(doc, f, p);
    });
  });
}
