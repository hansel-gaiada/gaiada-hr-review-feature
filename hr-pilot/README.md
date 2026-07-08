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

## Stack

- **Next.js 16** (App Router, Turbopack, Server Actions, Server Components)
- **PostgreSQL + Prisma 7** (driver adapter: `@prisma/adapter-pg`)
- **Auth.js (NextAuth v5)** — email/password (Credentials) + Google OAuth
- **Anthropic / OpenAI / custom OpenAI-compatible** — pluggable AI analysis provider
- Hand-rolled SVG chart components (`SpiderChart`, `TrendChart`) ported 1:1 from the design's
  `.dc.html` animation/hover math — no charting library.

## Local setup

1. **Database.** Either:
   - `docker compose up -d` (starts Postgres in a container), or
   - point `DATABASE_URL` in `.env` at any Postgres 14+ instance you already have running.

2. **Environment.** Copy `.env.example` to `.env` and fill in real values — at minimum
   `DATABASE_URL` and `AUTH_SECRET` (generate one with `openssl rand -base64 32`).

3. **Install, migrate, seed:**
   ```bash
   npm install
   npx prisma migrate deploy   # applies prisma/migrations
   npx prisma db seed          # loads the Gaiada demo company + people
   npm run dev
   ```
   The seed prints demo sign-in credentials (same password for all 8 seeded people — see
   `prisma/content.ts` for the roster and `DEMO_PASSWORD`). The login page also has one-click
   demo buttons for the three pilot personas (employee / manager / HR), which sign in with
   those same real credentials — they are not a bypass of auth.

4. Visit `http://localhost:3000`.

## Configuring AI analysis

The HR "AI analysis" tab calls a real LLM to draft a narrative + recommendation from an
employee's actual submitted scores and open answers. It needs an API key from **one** of:

- `ANTHROPIC_API_KEY` (+ optional `ANTHROPIC_MODEL`, default `claude-sonnet-5`)
- `OPENAI_API_KEY` (+ optional `OPENAI_MODEL`, default `gpt-5`)
- A custom OpenAI-compatible endpoint via `AI_BASE_URL` + `OPENAI_API_KEY`

...set as env vars, **or** configured by an HR user at `/hr/settings` (stored encrypted in the
database via `SETTINGS_ENCRYPTION_KEY`; the settings-page value takes precedence over env vars).
Without either, the AI tab shows a clear "not configured" state instead of failing.

Note: a Claude **Team/Pro** plan is for chat on claude.ai and does not include API access — you
need a separate Anthropic API key (console.anthropic.com) even if it belongs to the same org.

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
- **Competency framework editing.** The 7 competencies / 14 statements are seeded, not yet
  editable through the UI (would be a straightforward CRUD addition on top of the existing
  `Competency`/`Question` tables).
- **Demo data note.** Maya Kirana's own self-assessment is deliberately left incomplete at seed
  time (unlike the mockup) so the live "employee" login has a real self-assessment to walk
  through interactively rather than a pre-filled one.

## Project layout

```
prisma/                   schema, migrations, seed script + demo content
src/lib/domain/           pure scoring + access-control logic (no I/O)
src/lib/data/             Prisma-backed read models per page (dashboard/results/report/...)
src/lib/ai/               provider-agnostic AI analysis generation + settings encryption
src/app/(app)/            authenticated routes (dashboard, assessment, results, hr/*)
src/app/actions/          server actions (mutations), one file per feature area
src/components/charts/    SpiderChart / TrendChart (ported from the design's SVG math)
src/app/globals.css       design tokens + component classes ported from the design bundle
```
