// Gaiada mid-year review — competency framework, question bank, and demo
// company data. Used only by prisma/seed.ts to populate the database; once
// seeded, the database (not this file) is the source of truth. Editing
// competencies/questions after go-live should happen through an admin UI
// (not yet built — see README "Known gaps").

export const ANCHORS = ["Developing", "Emerging", "Reliable", "Strong", "Exemplary"] as const;

export const COMPETENCIES = [
  { key: "Craft", fullLabel: "Craft & Expertise" },
  { key: "Communication", fullLabel: "Communication" },
  { key: "Collaboration", fullLabel: "Collaboration" },
  { key: "Ownership", fullLabel: "Ownership & Reliability" },
  { key: "Initiative", fullLabel: "Initiative & Growth" },
  { key: "Problem Solving", fullLabel: "Problem Solving" },
  { key: "Leadership", fullLabel: "Leadership & Mentoring" },
] as const;

// index = competency index in COMPETENCIES
export const QUESTIONS: { c: number; self: string; other: string }[] = [
  { c: 0, self: "I deliver work that consistently meets Gaiada's quality bar.", other: "delivers work that consistently meets Gaiada's quality bar." },
  { c: 0, self: "I keep my craft sharp and bring current best practice into projects.", other: "keeps their craft sharp and brings current best practice into projects." },
  { c: 1, self: "I communicate clearly — in writing, in briefs, and in the room.", other: "communicates clearly — in writing, in briefs, and in the room." },
  { c: 1, self: "I surface progress and blockers early, before they become surprises.", other: "surfaces progress and blockers early, before they become surprises." },
  { c: 2, self: "I am easy to build with, across teams and disciplines.", other: "is easy to build with, across teams and disciplines." },
  { c: 2, self: "I give feedback with care, and receive it with grace.", other: "gives feedback with care, and receives it with grace." },
  { c: 3, self: "I honor deadlines and the commitments I make.", other: "honors deadlines and the commitments they make." },
  { c: 3, self: "I own outcomes fully — including the mistakes.", other: "owns outcomes fully — including the mistakes." },
  { c: 4, self: "I improve things without being asked.", other: "improves things without being asked." },
  { c: 4, self: "I actively pursue growth beyond my current role.", other: "actively pursues growth beyond their current role." },
  { c: 5, self: "I turn complex problems into clear, workable plans.", other: "turns complex problems into clear, workable plans." },
  { c: 5, self: "I stay effective when priorities shift or the brief is ambiguous.", other: "stays effective when priorities shift or the brief is ambiguous." },
  { c: 6, self: "I make the people around me better.", other: "makes the people around them better." },
  { c: 6, self: "I can be trusted to lead a project end to end.", other: "can be trusted to lead a project end to end." },
];

// Two open questions asked alongside every SELF / PEER / MANAGEMENT assessment.
export const OPEN_QUESTIONS: { self: string; otherTemplate: string }[] = [
  { self: "Name one piece of work from this cycle you are quietly proud of.", otherTemplate: "Name one thing {first} should be quietly proud of this cycle." },
  { self: "Where do you want to grow most in the next six months?", otherTemplate: "Where should {first} focus their growth in the next six months?" },
];

// The written reflection a manager can request from an employee once their
// profile reaches the "with management" stage.
export const REFLECTION_QUESTIONS: string[] = [
  "Looking at your released profile, what result are you most proud of?",
  "What support would make the next six months your best cycle?",
];

export const CYCLE_LABEL = "2025 · Year-End";
export const HISTORICAL_CYCLES = ["2024 · I", "2024 · II", "2025 · I"];

type PersonKey = "gm" | "pm" | "ai" | "web" | "cre" | "seo" | "smo" | "hr";

export const PEOPLE: Record<PersonKey, {
  email: string; name: string; first: string; roleTitle: string; department: string;
  systemRole: "STAFF" | "HR"; managerOf?: PersonKey[]; managerKey?: PersonKey; benchmarkKey?: string;
}> = {
  gm: { email: "putu.widiasa@gaiada.demo", name: "Putu Widiasa", first: "Putu", roleTitle: "General Manager", department: "Leadership", systemRole: "STAFF" },
  pm: { email: "sari.dewanti@gaiada.demo", name: "Sari Dewanti", first: "Sari", roleTitle: "Project Manager", department: "Delivery", systemRole: "STAFF", managerKey: "gm", managerOf: ["web", "cre", "seo", "smo"] },
  ai: { email: "arif.nugraha@gaiada.demo", name: "Arif Nugraha", first: "Arif", roleTitle: "AI Manager", department: "Technology", systemRole: "STAFF", managerKey: "gm" },
  web: { email: "maya.kirana@gaiada.demo", name: "Maya Kirana", first: "Maya", roleTitle: "Web Developer", department: "Engineering", systemRole: "STAFF", managerKey: "pm", benchmarkKey: "web" },
  cre: { email: "dimas.prasetyo@gaiada.demo", name: "Dimas Prasetyo", first: "Dimas", roleTitle: "Creative Designer", department: "Creative", systemRole: "STAFF", managerKey: "pm", benchmarkKey: "cre" },
  seo: { email: "lena.hartati@gaiada.demo", name: "Lena Hartati", first: "Lena", roleTitle: "SEO Specialist", department: "Growth", systemRole: "STAFF", managerKey: "pm", benchmarkKey: "seo" },
  smo: { email: "bagus.adi@gaiada.demo", name: "Bagus Adi", first: "Bagus", roleTitle: "Social Media Officer", department: "Growth", systemRole: "STAFF", managerKey: "pm", benchmarkKey: "smo" },
  hr: { email: "ayu.lestari@gaiada.demo", name: "Ayu Lestari", first: "Ayu", roleTitle: "People & Culture", department: "Operations", systemRole: "HR" },
};

export const STAFF: PersonKey[] = ["web", "cre", "seo", "smo"];

// Who has already reviewed whom this cycle (peer assessor -> subject).
// Maya (web) still owes reviews of Dimas (cre) and Lena (seo) — those are
// seeded as open tasks below instead, so the pilot logins have something
// live to do, and cre/seo's peer averages reflect only the reviewers who
// have actually submitted so far.
export const PEER_REVIEWS: { assessor: PersonKey; subject: PersonKey }[] = [
  { assessor: "cre", subject: "web" }, { assessor: "seo", subject: "web" }, { assessor: "smo", subject: "web" },
  { assessor: "seo", subject: "cre" }, { assessor: "smo", subject: "cre" },
  { assessor: "cre", subject: "seo" }, { assessor: "smo", subject: "seo" },
];

// Assigned-but-not-yet-submitted peer review tasks (seeded as empty
// IN_PROGRESS assessments — their existence *is* the assignment, since
// peer pairing isn't derivable from the org chart the way self/management
// assessments are).
export const OPEN_PEER_TASKS: { assessor: PersonKey; subject: PersonKey }[] = [
  { assessor: "web", subject: "cre" },
  { assessor: "web", subject: "seo" },
  { assessor: "pm", subject: "ai" },
];

export const MANAGEMENT_REVIEWS: PersonKey[] = ["web", "cre"]; // subjects with a submitted management assessment

// Maya's (web) own self-assessment is deliberately left as an open task —
// she's the live employee-login demo persona, so the interactive
// self-portrait flow should still be waiting for her the first time she
// signs in. Everyone else's is pre-submitted so their profiles/reports have
// something to show without requiring a login that doesn't exist.
export const SELF_REVIEWS: PersonKey[] = ["pm", "cre", "seo", "smo"];

// Per-competency averages used to derive realistic per-question demo answers
// (see prisma/seed.ts: deriveAnswer). Order matches COMPETENCIES.
export const SCORES: Record<string, { self?: number[]; peer?: number[]; mgmt?: number[]; history: number[] }> = {
  web: { self: [3.8, 3.4, 4.0, 4.2, 3.6, 3.9, 3.0], peer: [4.1, 3.6, 4.4, 4.3, 3.8, 4.0, 3.4], mgmt: [4.0, 3.5, 4.2, 4.4, 4.0, 4.1, 3.2], history: [3.2, 3.5, 3.7, 3.9] },
  cre: { self: [4.4, 3.2, 3.6, 3.1, 4.2, 3.8, 3.3], peer: [4.2, 3.0, 3.7, 3.3, 4.0, 3.6, 3.1], mgmt: [4.3, 3.1, 3.5, 3.2, 4.1, 3.7, 3.0], history: [3.4, 3.5, 3.6, 3.6] },
  seo: { self: [3.6, 4.0, 3.9, 4.1, 3.4, 3.7, 3.5], peer: [3.7, 4.2, 4.0, 4.2, 3.5, 3.6, 3.6], history: [3.3, 3.5, 3.7, 3.8] },
  smo: { self: [3.3, 3.9, 4.1, 3.4, 3.6, 3.2, 3.0], history: [3.0, 3.2, 3.4, 3.5] },
};

export const BENCHMARKS: Record<string, number[]> = {
  web: [4.0, 3.4, 3.4, 3.8, 3.4, 3.8, 2.8],
  cre: [4.2, 3.2, 3.4, 3.4, 3.6, 3.4, 2.8],
  seo: [3.8, 3.6, 3.4, 3.8, 3.4, 3.6, 2.8],
  smo: [3.6, 4.0, 3.8, 3.6, 3.6, 3.2, 2.8],
};

// assessor -> subject -> [openAnswer1, openAnswer2]. Only seeded where the
// prototype had hand-written demo copy; other submitted assessments still
// exist, just without open-text answers (the UI renders "—" for those).
export const OPEN_TEXT: Record<string, Record<string, [string, string]>> = {
  web: {
    self: ["The Kirana Living checkout rebuild — shipped a week early, zero regressions, and the client renewed on the spot.", "Technical direction. I want to own architecture decisions for a full project, not just my tickets."],
    cre: ["The way she unblocked the whole team during the March launch without making anyone feel slow.", "Delegating — she quietly absorbs work that other people should be stretched by."],
    seo: ["Her code reviews teach. Half of what I know about our stack came from her comments.", "Speaking up earlier in kickoffs — her best ideas tend to arrive in week two."],
    smo: ["Maya is the person you want in the room when production is on fire.", "Letting go of perfect — some of her polish time belongs to bigger problems."],
    pm: ["The most dependable pair of hands in engineering — commitments made are commitments kept.", "Give her a workstream to lead. The leadership score is a ceiling of opportunity, not ability."],
  },
  cre: {
    self: ["The Nusa Coffee rebrand — the client teared up at the reveal.", "Writing things down. My head runs faster than my handovers."],
    web: ["A visual instinct that elevates every deck he touches.", "Sharing context earlier — his best work arrives fully formed, but late."],
    seo: ["He makes ambitious ideas feel inevitable in front of clients.", "Slack messages are not documentation — the team needs his thinking on paper."],
    smo: ["The bravest creative swings in the studio, and most of them land.", "Timelines. Brilliance at 11pm on deadline day is still a risk."],
    pm: ["Portfolio-defining creative work this cycle — twice.", "Structure and communication. Talent has never been the question."],
  },
};

export const AI_TEXT: Record<string, { paragraphs: string[]; strengths: string[]; growths: string[]; recommendation: string }> = {
  web: {
    paragraphs: [
      "Across three vantage points, Maya's profile is unusually consistent — self, peers, and management agree within half a point on every competency. That pattern usually signals honest self-awareness and a reputation that was earned, not performed. Ownership (4.3) and Collaboration (4.2) lead the profile, both comfortably above the Web Developer benchmark.",
      "The one soft axis is Leadership (3.2) — and the raw text suggests it is a ceiling of opportunity rather than ability: management's own note asks for her to be given a workstream to lead. Notably, peers rate her above her own self-scores on six of seven competencies; the inverse gap on Craft says she holds herself to a stricter bar than the room does. Growth is steady — up 0.7 overall across four cycles, with no regression on any axis.",
    ],
    strengths: ["Ownership & Reliability — 4.3 · above benchmark", "Collaboration — 4.2 · above benchmark"],
    growths: ["Leadership & Mentoring — 3.2 · benchmark 2.8", "Communication — 3.5 · benchmark 3.4"],
    recommendation: "Advance to the Senior Web Developer track — and commission her first project lead role in Q4 to convert the leadership gap into evidence.",
  },
  cre: {
    paragraphs: [
      "Dimas's profile is the classic specialist silhouette — exceptional Craft (4.3) and Initiative (4.1) against a visible dip in Communication (3.1) and Ownership (3.2). All three perspectives agree on both the peaks and the valleys, which makes this a reliable read rather than a perception problem.",
      "The open answers are unanimous to the word: the work is portfolio-defining, and it arrives late with too little context. His growth curve has been flat for two cycles (3.5 → 3.6 → 3.6), which for a talent of this level reads as an environment problem — the craft ceiling is spent, and the next step is operational.",
    ],
    strengths: ["Craft & Expertise — 4.3 · above benchmark", "Initiative & Growth — 4.1 · above benchmark"],
    growths: ["Communication — 3.1 · benchmark 3.2", "Ownership & Reliability — 3.2 · benchmark 3.4"],
    recommendation: "Hold level this cycle. Pair him with a delivery partner, commission a communication coach, and revisit at year-end — the promotion case is one habit away.",
  },
};

// userKey -> release stage this cycle (0 sealed, 1 with management, 2 released).
// web (Maya) has no entry — her profile can't be released until she submits
// her own self-assessment live, which is the point of the demo.
export const RELEASE_STAGE: Record<string, number> = { cre: 1 };

export const DEMO_PASSWORD = "GaiadaPilot!2026";
