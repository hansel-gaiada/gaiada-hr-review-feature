# Gaiada People & Performance — HR Assessment Pilot

A real, production-shaped implementation of the "HR Assessment Pilot" design handoff in
`../project/HR Assessment Pilot.dc.html` (see `../chats/chat1.md` for the design brief and
iteration history). Next.js (App Router) + PostgreSQL + Prisma + Auth.js, styled with the
"Luxury Minimalist" design system ported into `src/app/globals.css`.

## What this is

Three assessment perspectives (self / peer / management) roll up into a per-employee profile,
released to the employee's manager and then the employee in two HR-controlled stages. Peer
reviewer identities stay masked everywhere except an explicit, audited HR "reveal." Employees
log in, complete their own assessments, view their released results (three chart layouts); HR
reviews every submission, runs an AI-drafted analysis, and controls release.

HR can also **author the questionnaire** (competencies + statements) in-app or in bulk via CSV,
and **export results** as CSV or branded PDF — per person or as one bundle — with the AI
analysis backed by a **pluggable provider** (Anthropic, OpenAI, DeepSeek, a local Ollama/LM
Studio server, or any OpenAI-compatible host).

## Stack

- **Next.js 16** (App Router, Turbopack, Server Actions, Server Components)
- **PostgreSQL + Prisma 7** (driver adapter: `@prisma/adapter-pg`)
- **Auth.js (NextAuth v5)** — email/password (Credentials) + Google OAuth
- **Pluggable AI** — Anthropic, OpenAI, DeepSeek, local (Ollama/LM Studio/vLLM), or any
  OpenAI-compatible endpoint
- **PDF export** via `pdfkit` (server-side, no headless browser); brand fonts embedded
- Hand-rolled SVG chart components (`SpiderChart`, `TrendChart`) ported 1:1 from the design's
  `.dc.html` animation/hover math — no charting library.

## Questionnaire authoring (HR → `/hr/questionnaire`)

- In-app editor to add/edit/reorder competencies, rated statements, and the open prompts.
- **CSV export** of the whole framework, and **CSV bulk import** to add/update in one shot.
  - Format — one row per statement: `competency_key, competency_label, competency_order,
    question_order, self_text, other_text`. The export is exactly this shape, so it round-trips.
  - Without **Replace all**, rows are upserted (competency by key, statement by competency +
    order). **Replace all** rebuilds the framework and is blocked once the active cycle has
    submitted assessments, so it can never corrupt existing scores. Deleting a statement that
    already has answers is likewise blocked.

## Results export (HR → `/hr/export`, or any report/results page)

- **Formats:** CSV or branded PDF (radar, competency table, growth trend, brand fonts).
- **Scope:** an individual report, or a **bundle** of every complete profile (HR) / your team
  (manager) in one file.
- **Sections** are selectable for HR & managers — clean scores, raw extraction (peers masked
  unless HR reveals), AI analysis, employee reflection. **Employees can export only their own
  clean aggregate summary** (enforced server-side, not just hidden in the UI).
- Every export writes an `AuditLog` entry (who exported what, and whether peers were revealed).

## Local setup (quick start)

A fresh clone has no `.env`, no database, and no seeded data (all gitignored or DB-side), so
first run needs a one-time bring-up. It's one command:

```bash
npm install         # also generates the Prisma client (postinstall)
npm run setup       # creates .env (with secrets), provisions the DB, migrates, seeds
npm run dev         # http://localhost:3000
```

`npm run setup` is idempotent and never drops data. It will:

1. create `.env` from `.env.example` with freshly generated `AUTH_SECRET` / `SETTINGS_ENCRYPTION_KEY`,
2. best-effort create the Postgres role + database named in `DATABASE_URL` (using a local
   `postgres` superuser, or `ADMIN_DATABASE_URL` if set) — skipped automatically if the DB is
   already reachable, e.g. when you use Docker,
3. run `prisma migrate deploy` and seed the Gaiada demo company + people.

**Database options:**

- **Docker** (nothing to provision): `docker compose up -d` first — it creates `hr_pilot`
  with the `gaiada/gaiada` credentials the default `.env` expects. Then `npm run setup`.
- **Existing Postgres 14+:** point `DATABASE_URL` at it. If `npm run setup` can't reach a
  superuser to auto-create the role/db, it prints the two `CREATE ROLE`/`CREATE DATABASE`
  statements to run once, then re-run setup.

Other scripts: `npm run db:migrate`, `npm run db:seed`, `npm run db:reset` (drops & re-seeds).

The seed prints demo sign-in credentials (same password for all 8 seeded people — see
`prisma/content.ts` for the roster and `DEMO_PASSWORD`). The login page also has one-click demo
buttons for the three pilot personas (employee / manager / HR), which sign in with those same
real credentials — they are not a bypass of auth. Visit `http://localhost:3000`.

## Configuring AI analysis

The HR "AI analysis" tab calls a real LLM to draft a narrative + recommendation from an
employee's actual submitted scores and open answers. Pick a provider with `AI_PROVIDER` and set
the matching vars — or, better, configure it in-app at `/hr/settings` (any HR user; no redeploy):

| `AI_PROVIDER` | Vars | Notes |
| --- | --- | --- |
| `anthropic` | `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`, default `claude-sonnet-5`) | Anthropic API |
| `openai` | `OPENAI_API_KEY` (+ `OPENAI_MODEL`, default `gpt-5`) | OpenAI API |
| `deepseek` | `DEEPSEEK_API_KEY` (+ `DEEPSEEK_MODEL`, default `deepseek-chat`) | Cheap, OpenAI-compatible |
| `local` | `AI_BASE_URL` (e.g. `http://localhost:11434/v1`) + `AI_MODEL`; key optional | Ollama / LM Studio / vLLM running Hermes etc. |
| `custom` | `AI_BASE_URL` + `AI_API_KEY` + `AI_MODEL` | Any OpenAI-compatible host (Together, Groq, OpenRouter, self-hosted) |

The `/hr/settings` value (stored encrypted via `SETTINGS_ENCRYPTION_KEY`) takes precedence over
env vars. All non-Anthropic providers share one OpenAI-protocol client, differing only by base
URL/model; local endpoints may run with no API key. Without any usable config, the AI tab shows
a clear "not configured" state instead of failing.

Note: a Claude **Team/Pro** plan is for chat on claude.ai and does not include API access — you
need a separate Anthropic API key (console.anthropic.com), or use DeepSeek / a local model to
avoid per-call cost entirely.

## Google sign-in

Set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` to enable the "Continue with Google" button.
Any Google account can authenticate, but access is still gated by role: signing in only works
for an email that HR has already created a `User` record for (see `prisma/seed.ts` for how
records are provisioned — there is no self-serve signup).

## Access model (matches the design brief exactly)

- **Employee** — only their own tasks (self + assigned peer reviews). Sees their own results
  only once HR releases (stage 2).
- **Manager** — assesses only their direct reports. Sees a report's profile only once HR
  releases it to management (stage 1), and may request a written reflection from the employee
  at that point.
- **HR** — sees everyone, controls the two-stage release (`Sealed → Release to management →
  Release to employee`, plus an explicit `Reseal`), and can reveal peer identities (audited via
  `AuditLog`).

All of this is enforced in `src/lib/domain/access.ts` + re-checked in every server action and
page load (`src/lib/session.ts`), not just hidden in the UI.

## Known simplifications vs. the original design mockup

The mockup was a client-side prototype with hand-authored sample data; recreating it as a real
system meant making a few decisions the mockup didn't have to:

- **Ledger questionnaire style.** The design describes two interaction styles ("focus" —
  one-at-a-time, and "ledger" — single scrolling page). Only "focus" is implemented; the
  underlying data model doesn't care which UI renders it, so "ledger" is a follow-up UI, not a
  data-model change.
- **Peer assignment.** Who reviews whom is seeded data (`prisma/content.ts`), not yet an
  admin-facing tool — a real rollout needs an HR-facing peer-assignment screen.
- **Demo data note.** Maya Kirana's own self-assessment is deliberately left incomplete at seed
  time (unlike the mockup) so the live "employee" login has a real self-assessment to walk
  through interactively rather than a pre-filled one.

## Project layout

```
prisma/                   schema, migrations, seed script + demo content
src/lib/domain/           pure scoring + access-control logic (no I/O)
src/lib/data/             Prisma-backed read models per page (dashboard/results/report/...)
src/lib/ai/               provider-agnostic AI analysis generation + settings encryption
src/lib/export/           results export: access rules, payload builder, CSV + PDF renderers
src/lib/data/questionnaire.ts  framework read/serialize + CSV parse/import (with guards)
src/app/(app)/            authenticated routes (dashboard, assessment, results, hr/*)
src/app/api/export/       results export endpoints (individual + bundle); questionnaire CSV
src/app/actions/          server actions (mutations), one file per feature area
src/components/charts/    SpiderChart / TrendChart (ported from the design's SVG math)
src/app/globals.css       design tokens + component classes ported from the design bundle
```
