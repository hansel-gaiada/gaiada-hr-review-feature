// Convenience shortcuts for the pilot only — these sign in with real
// credentials (the seeded demo password), they are not a bypass of auth.
// Must match prisma/content.ts PEOPLE + DEMO_PASSWORD.
export const DEMO_PASSWORD = "GaiadaPilot!2026";

export const DEMO_PERSONAS = [
  { tag: "Employee", email: "maya.kirana@gaiada.demo", name: "Maya Kirana", role: "Web Developer · Engineering", note: "Complete a self portrait and peer reviews — then see your released profile." },
  { tag: "Manager", email: "sari.dewanti@gaiada.demo", name: "Sari Dewanti", role: "Project Manager · Delivery", note: "Assess your team, alongside your own reviews." },
  { tag: "People & Culture", email: "ayu.lestari@gaiada.demo", name: "Ayu Lestari", role: "People & Culture · Operations", note: "Read every submission, run the analysis, and release results." },
] as const;
