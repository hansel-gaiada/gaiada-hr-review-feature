// Keep in sync with prisma/content.ts ANCHORS — that file seeds the demo
// data, this one labels the same fixed 1–5 scale at runtime.
export const ANCHORS = ["Developing", "Emerging", "Reliable", "Strong", "Exemplary"] as const;

export function anchorFor(value: number) {
  const idx = Math.max(0, Math.min(4, Math.round(value) - 1));
  return ANCHORS[idx];
}

// Release workflow stages, shared by results/report pages and stage-change actions.
export const STAGE = { SEALED: 0, WITH_MANAGEMENT: 1, RELEASED: 2 } as const;

export function stageLabel(stage: number) {
  return stage === STAGE.RELEASED ? "Released" : stage === STAGE.WITH_MANAGEMENT ? "With management" : "Sealed";
}

export function nextStageAction(stage: number) {
  return stage === STAGE.RELEASED ? null : stage === STAGE.WITH_MANAGEMENT ? "Release to employee" : "Release to management";
}
