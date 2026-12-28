# SkillSetu

> SkillSetu is a learning intelligence platform that replaces self-rated skills with randomized, server-evaluated diagnostics, topic-level micro-gap isolation, and gated study-before-retest remediation.

---

## Core Capabilities

- **Randomized Skill Diagnostics:** Supports Single-Skill (`2` randomized questions per topic) and All-in-One (`up to 4 skills`, `6` questions per skill) assessments across `Beginner`, `Intermediate`, and `Advanced` levels, backed by an active-session lock and resume recovery.
- **Zero-Trust Grading & Snapshots:** Keeps answer keys and explanations strictly on the server while an assessment is `IN_PROGRESS`. Completed assessments persist immutable question and answer snapshots for review.
- **Competency Gap Remediation:** Isolates failed topics (`< 75%`) into tracked gaps (`SUSPECTED` → `LEARNING` → `CLEARED`). Learners review topic study notes and curated YouTube tutorials, confirm study completion, and unlock a `5`-question Topic Mini-Retest.
- **Job Description & Resume PDF Analysis:** Extracts text from a pasted JD or an uploaded Resume PDF in memory (applying best-effort PII scrubbing without persisting uploaded files), matches skills against the catalog, and prepares prefilled diagnostics.
- **Learner Dashboard & Reports:** Tracks assessment score progression over time, `Beg` / `Int` / `Adv` skill mastery, active competency gaps, pending JD/resume progress, and completed assessment reports.
- **Admin Portal (`/admin`):** Provides platform telemetry, curriculum/topic/alias management, question moderation, manual study note authoring, YouTube tutorial warm-up, and Stage-2 verified AI question generation.

---

## How It Works

1. **Choose a Diagnostic Path:** Learners select Single-Skill or All-in-One assessments manually, paste a Job Description, or upload a Resume PDF to match against catalog skills.
2. **Take a Randomized Quiz:** The server composes an assessment from verified database questions (prioritizing unseen items and shuffling option order) while withholding answer keys and explanations during `IN_PROGRESS` sessions.
3. **Evaluate & Isolate Gaps:** Submitting an assessment grades answers against immutable snapshots on the server, updates `Beg` / `Int` / `Adv` skill mastery on full assessments, and isolates topics scoring below `75%` as competency gaps (`SUSPECTED`).
4. **Study Before Retest:** For each gap, learners review topic study notes and curated YouTube tutorials, confirm study completion (`LEARNING`), and unlock a `5`-question Topic Mini-Retest.
5. **Clear Gaps & Track Readiness:** Passing the mini-retest (`75%+`) marks the topic `CLEARED` and updates dashboard progression and target role readiness.

---

## Tech Stack

- **Frontend (`client/`):** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide Icons, Recharts, Framer Motion, DOMPurify, Supabase JS
- **Backend (`server/`):** Node.js, Express, TypeScript, Prisma ORM (`5.22.0`), Supabase PostgreSQL & Auth (`jose` JWT verification), Zod, Multer, `pdf-parse`

---

## Project Structure

```text
skillsetu/
├── README.md
├── package.json              # npm workspaces root scripts
├── client/                   # React + Vite frontend
│   ├── vercel.json           # SPA rewrite config for Vercel
│   └── src/
│       ├── components/       # UI primitives, landing, dashboard, exam, gaps, admin
│       ├── context/          # AuthContext (Supabase session + away-from-page timeout)
│       ├── lib/              # Fetch wrapper, API clients, markdown sanitizer
│       └── pages/            # Route views
└── server/                   # Express + Prisma API
    ├── config/               # Operational thresholds & AI provider configuration
    ├── prisma/
    │   ├── schema.prisma     # PostgreSQL schema
    │   ├── sql/              # Partial unique index for active assessments
    │   └── scripts/          # AI bank refill & admin promotion CLI scripts
    └── src/
        ├── index.ts          # Express entrypoint, CORS, rate limiting, /api/health
        ├── middleware/       # JWT auth, admin guard, security headers, error handling
        ├── modules/          # Domain logic (quiz, scoring, gaps, roles, AI, admin)
        └── routes/           # Thin Zod-validated REST route adapters
```

---

## System & Database Setup

SkillSetu uses [Supabase](https://supabase.com) for PostgreSQL storage and JWT-based authentication, managed locally through npm workspaces (`client/` and `server/`):

```bash
# Install workspace dependencies
npm install

# Validate and apply the Prisma schema
npm run db:validate
npm run db:generate
npm run db:migrate --workspace=server -- --name init
```

Applying `server/prisma/sql/in_progress_unique_index.sql` in the Supabase SQL Editor enforces a partial unique constraint allowing at most one `IN_PROGRESS` assessment per learner.

```bash
# Start local development servers
npm run dev:server   # Express API on http://localhost:4000
npm run dev:client   # Vite frontend on http://localhost:5173
```

---

## Deployment Architecture

- **Backend (`server/`):** Designed for Node.js hosts such as Render or Railway from the repository root (`npm install && npm run build --workspace=server`, started with `npm start`), exposing `GET /api/health` for database connectivity checks.
- **Frontend (`client/`):** Builds as a static Vite SPA (`npm run build` targeting `dist/`) for Vercel with `client/vercel.json` handling client-side route rewrites.
- **Authentication:** Supabase Authentication handles session issuance and requires the deployed frontend origin in its allowed redirect configuration.

---

## Workspace Commands

| Command | Purpose |
|---|---|
| `npm run dev:server` | Starts the Express API in watch mode (`http://localhost:4000`) |
| `npm run dev:client` | Starts the Vite React dev server (`http://localhost:5173`) |
| `npm start` | Runs the compiled production server (`server/dist/src/index.js`) |
| `npm run typecheck` | Type-checks both `server` and `client` workspaces |
| `npm run build` | Generates the Prisma Client and builds `server` and `client` |
| `npm run db:validate` | Validates `server/prisma/schema.prisma` |
| `npm run db:generate` | Generates the Prisma Client |
| `npm run bank:fill --workspace=server -- --target=8` | Populates verified AI MCQs across approved topics |
| `npm run admin:promote --workspace=server -- <email>` | Grants `/admin` access to an existing user record |
