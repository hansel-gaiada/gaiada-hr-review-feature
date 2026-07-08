"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

type Section = "clean" | "extraction" | "ai" | "reflection";
const SECTION_LABELS: Record<Section, string> = {
  clean: "Clean scores + profile",
  extraction: "Raw extraction (all assessors)",
  ai: "AI analysis narrative",
  reflection: "Employee reflection",
};

/**
 * Download controls for a results/report export.
 * - `chooseSections`: HR/managers pick which sections; employees pass false
 *   (they always get the clean aggregate only, server-enforced).
 * - `canReveal`: HR only — include unmasked peer identities (audited).
 * - `base`: the export endpoint, e.g. `/api/export/results/<id>` or `/api/export/bundle`.
 */
export function ExportControls({
  base,
  chooseSections,
  canReveal,
  compact,
}: {
  base: string;
  chooseSections: boolean;
  canReveal: boolean;
  compact?: boolean;
}) {
  const allSections: Section[] = ["clean", "extraction", "ai", "reflection"];
  const [selected, setSelected] = useState<Set<Section>>(new Set(chooseSections ? allSections : ["clean"]));
  const [reveal, setReveal] = useState(false);

  function href(format: "csv" | "pdf") {
    const params = new URLSearchParams({ format });
    if (chooseSections) params.set("sections", [...selected].join(","));
    if (canReveal && reveal) params.set("reveal", "1");
    return `${base}?${params.toString()}`;
  }

  function toggle(s: Section) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  const nothingSelected = chooseSections && selected.size === 0;

  return (
    <div style={{ background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: compact ? 20 : 30 }}>
      <div style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>Export</div>
      {chooseSections ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 20px", marginTop: 15 }}>
          {allSections.map((s) => (
            <label key={s} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" checked={selected.has(s)} onChange={() => toggle(s)} />
              {SECTION_LABELS[s]}
            </label>
          ))}
        </div>
      ) : (
        <div style={{ fontSize: 13, opacity: 0.65, marginTop: 12 }}>Your profile summary (aggregate scores + growth).</div>
      )}

      {canReveal && (
        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12, cursor: "pointer", marginTop: 15, opacity: 0.8 }}>
          <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} />
          Reveal peer identities in extraction (audited)
        </label>
      )}

      <div style={{ display: "flex", gap: 15, marginTop: 20, flexWrap: "wrap" }}>
        <a href={nothingSelected ? undefined : href("pdf")} aria-disabled={nothingSelected}>
          <Button size="sm" variant="solid" type="button" disabled={nothingSelected}>Download PDF</Button>
        </a>
        <a href={nothingSelected ? undefined : href("csv")} aria-disabled={nothingSelected}>
          <Button size="sm" variant="ghost" type="button" disabled={nothingSelected}>Download CSV</Button>
        </a>
      </div>
    </div>
  );
}
