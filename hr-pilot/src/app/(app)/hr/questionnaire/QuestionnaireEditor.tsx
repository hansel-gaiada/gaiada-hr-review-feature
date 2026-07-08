"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import {
  addCompetency, updateCompetency, deleteCompetency, moveCompetency,
  addQuestion, updateQuestion, deleteQuestion, moveQuestion,
  updateOpenPrompt, importQuestionnaireCsv, type ImportState,
} from "@/app/actions/questionnaire-actions";
import type { QuestionnaireFramework } from "@/lib/data/questionnaire";

const importInitial: ImportState = { error: null, message: null };
const eyebrow: React.CSSProperties = { fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.6 };
const inputStyle: React.CSSProperties = {
  width: "100%", background: "transparent", border: "none", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 35%, transparent)",
  padding: "8px 0", fontSize: 14, lineHeight: "22px", color: "var(--text-primary)", outline: "none",
};

export function QuestionnaireEditor({ framework, hasSubmissions }: { framework: QuestionnaireFramework; hasSubmissions: boolean }) {
  const [importState, importAction, importing] = useActionState(importQuestionnaireCsv, importInitial);
  const [editingComp, setEditingComp] = useState<string | null>(null);
  const [editingQ, setEditingQ] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [showAddComp, setShowAddComp] = useState(false);

  const assessmentPrompts = framework.openPrompts.filter((p) => p.kind === "ASSESSMENT");

  return (
    <div>
      {hasSubmissions && (
        <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: 20, marginTop: 20 }}>
          <div style={{ fontSize: 13, lineHeight: "20px", opacity: 0.75 }}>
            This cycle already has submitted assessments. You can still edit wording, but deleting a question or replacing the whole framework is blocked to protect existing scores.
          </div>
        </div>
      )}

      {/* ---- CSV import / export ---- */}
      <div style={{ marginTop: 40 }}>
        <div style={eyebrow}>Bulk via CSV</div>
        <Separator style={{ marginTop: 12 }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start", marginTop: 20 }}>
          <a href="/api/questionnaire/export" style={{ textDecoration: "none" }}>
            <Button size="sm" variant="ghost" type="button">Export current CSV</Button>
          </a>
          <form action={importAction} style={{ display: "flex", flexWrap: "wrap", gap: 15, alignItems: "center" }}>
            <input type="file" name="file" accept=".csv,text/csv" required style={{ fontSize: 13 }} />
            <label style={{ fontSize: 12, display: "inline-flex", gap: 6, alignItems: "center", opacity: hasSubmissions ? 0.4 : 0.75 }}>
              <input type="checkbox" name="replaceAll" disabled={hasSubmissions} /> Replace all
            </label>
            <Button size="sm" variant="solid" type="submit" disabled={importing}>{importing ? "Importing…" : "Import CSV"}</Button>
          </form>
        </div>
        <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 12, maxWidth: 640 }}>
          One row per question: <code>competency_key, competency_label, competency_order, question_order, self_text, other_text</code>.
          Export gives you the current framework in exactly this shape. Without &ldquo;Replace all&rdquo;, rows are upserted (competency by key, question by competency+order).
        </div>
        {importState.error && <div style={{ fontSize: 12, color: "var(--accent)", opacity: 0.85, marginTop: 10 }}>{importState.error}</div>}
        {importState.message && <div style={{ fontSize: 12, opacity: 0.7, marginTop: 10 }}>{importState.message}</div>}
      </div>

      {/* ---- Competencies & questions ---- */}
      <div style={{ marginTop: 50 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15 }}>
          <div style={eyebrow}>Competencies &amp; statements</div>
          <Button size="sm" variant="ghost" type="button" onClick={() => setShowAddComp((v) => !v)}>{showAddComp ? "Cancel" : "Add competency"}</Button>
        </div>
        <Separator style={{ marginTop: 12 }} />

        {showAddComp && (
          <form action={async (fd) => { await addCompetency(fd); setShowAddComp(false); }} style={{ display: "flex", flexWrap: "wrap", gap: 15, alignItems: "flex-end", padding: "20px 0" }}>
            <div style={{ flex: "1 1 140px" }}>
              <div style={eyebrow}>Key</div>
              <input name="key" placeholder="e.g. Craft" required style={inputStyle} />
            </div>
            <div style={{ flex: "2 1 240px" }}>
              <div style={eyebrow}>Full label</div>
              <input name="fullLabel" placeholder="e.g. Craft & Expertise" style={inputStyle} />
            </div>
            <Button size="sm" variant="solid" type="submit">Add</Button>
          </form>
        )}

        {framework.competencies.map((c, ci) => (
          <div key={c.id} style={{ padding: "25px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
            {editingComp === c.id ? (
              <form action={async (fd) => { await updateCompetency(c.id, fd); setEditingComp(null); }} style={{ display: "flex", flexWrap: "wrap", gap: 15, alignItems: "flex-end" }}>
                <div style={{ flex: "1 1 140px" }}><div style={eyebrow}>Key</div><input name="key" defaultValue={c.key} required style={inputStyle} /></div>
                <div style={{ flex: "2 1 240px" }}><div style={eyebrow}>Full label</div><input name="fullLabel" defaultValue={c.fullLabel} style={inputStyle} /></div>
                <Button size="sm" variant="solid" type="submit">Save</Button>
                <Button size="sm" variant="ghost" type="button" onClick={() => setEditingComp(null)}>Cancel</Button>
              </form>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 15 }}>
                <div>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, lineHeight: "28px" }}>{c.fullLabel}</span>
                  <Badge variant="outline" style={{ marginLeft: 12, opacity: 0.7 }}>{c.key}</Badge>
                </div>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <IconBtn label="↑" disabled={ci === 0} onClick={() => moveCompetency(c.id, "up")} />
                  <IconBtn label="↓" disabled={ci === framework.competencies.length - 1} onClick={() => moveCompetency(c.id, "down")} />
                  <TextBtn label="Edit" onClick={() => setEditingComp(c.id)} />
                  <ConfirmBtn label="Delete" onConfirm={() => deleteCompetency(c.id)} />
                </div>
              </div>
            )}

            <div style={{ marginTop: 18, paddingLeft: 4 }}>
              {c.questions.map((q, qi) => (
                <div key={q.id} style={{ padding: "12px 0", borderTop: qi === 0 ? "none" : "0.5px solid color-mix(in srgb, var(--hairline) 10%, transparent)" }}>
                  {editingQ === q.id ? (
                    <form action={async (fd) => { await updateQuestion(q.id, fd); setEditingQ(null); }}>
                      <div style={eyebrow}>Self phrasing (first person)</div>
                      <input name="selfText" defaultValue={q.selfText} required style={inputStyle} />
                      <div style={{ ...eyebrow, marginTop: 10 }}>Other phrasing (about someone; follows their name)</div>
                      <input name="otherText" defaultValue={q.otherText} required style={inputStyle} />
                      <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                        <Button size="sm" variant="solid" type="submit">Save</Button>
                        <Button size="sm" variant="ghost" type="button" onClick={() => setEditingQ(null)}>Cancel</Button>
                      </div>
                    </form>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 15, alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, lineHeight: "22px" }}>{q.selfText}</div>
                        <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.5, marginTop: 2 }}>… {q.otherText}</div>
                      </div>
                      <div style={{ display: "flex", gap: 10, alignItems: "center", flexShrink: 0 }}>
                        <IconBtn label="↑" disabled={qi === 0} onClick={() => moveQuestion(q.id, "up")} />
                        <IconBtn label="↓" disabled={qi === c.questions.length - 1} onClick={() => moveQuestion(q.id, "down")} />
                        <TextBtn label="Edit" onClick={() => setEditingQ(q.id)} />
                        <ConfirmBtn label="Delete" onConfirm={() => deleteQuestion(q.id)} />
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {addingTo === c.id ? (
                <form action={async (fd) => { await addQuestion(c.id, fd); setAddingTo(null); }} style={{ padding: "12px 0", borderTop: "0.5px solid color-mix(in srgb, var(--hairline) 10%, transparent)" }}>
                  <div style={eyebrow}>Self phrasing (first person)</div>
                  <input name="selfText" placeholder="I …" required style={inputStyle} />
                  <div style={{ ...eyebrow, marginTop: 10 }}>Other phrasing (follows a name)</div>
                  <input name="otherText" placeholder="… delivers …" required style={inputStyle} />
                  <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                    <Button size="sm" variant="solid" type="submit">Add statement</Button>
                    <Button size="sm" variant="ghost" type="button" onClick={() => setAddingTo(null)}>Cancel</Button>
                  </div>
                </form>
              ) : (
                <div style={{ marginTop: 12 }}>
                  <TextBtn label="+ Add statement" onClick={() => setAddingTo(c.id)} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ---- Open prompts ---- */}
      <div style={{ marginTop: 50 }}>
        <div style={eyebrow}>Open questions (asked after the rated statements)</div>
        <Separator style={{ marginTop: 12 }} />
        {assessmentPrompts.map((p) => (
          <form key={p.id} action={updateOpenPrompt.bind(null, p.id)} style={{ padding: "20px 0", borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)" }}>
            <div style={eyebrow}>Self prompt</div>
            <input name="selfPrompt" defaultValue={p.selfPrompt} required style={inputStyle} />
            <div style={{ ...eyebrow, marginTop: 10 }}>Other prompt (use {"{first}"} for the subject&rsquo;s first name)</div>
            <input name="otherTemplate" defaultValue={p.otherPromptTemplate ?? ""} style={inputStyle} />
            <div style={{ marginTop: 12 }}><Button size="sm" variant="ghost" type="submit">Save prompt</Button></div>
          </form>
        ))}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={{ background: "none", border: "none", cursor: disabled ? "default" : "pointer", fontSize: 14, opacity: disabled ? 0.2 : 0.6, color: "var(--text-primary)", padding: 2 }}>{label}</button>
  );
}
function TextBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>{label}</button>
  );
}
function ConfirmBtn({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { if (armed) onConfirm(); else { setArmed(true); setTimeout(() => setArmed(false), 3000); } }}
      style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: armed ? 1 : 0.6, color: "var(--accent)" }}
    >
      {armed ? "Confirm?" : label}
    </button>
  );
}
