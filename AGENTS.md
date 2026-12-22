# AGENTS.md — SkillSetu Repository Guide for AI Agents & Contributors

Read this file before modifying anything in this repository.

---

## 1. Source of Truth (Priority Order)
1. **[`docs/SPEC_CORRECTIONS.md`](docs/SPEC_CORRECTIONS.md)** — **Highest priority.** Overrides `docs/SPEC.md` wherever they conflict.
2. **[`docs/SPEC.md`](docs/SPEC.md)** — Locked system specification, Prisma schema baseline, UI tokens, algorithms, Owner Decisions `D1–D7`, defaults, and risks.
3. **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — System architecture reference.

---

## 2. Non-Negotiable Rules
- **No Unasked Execution:** Do **not** implement phase code or commit to Git unless the owner explicitly asks or runs `/gsd-execute-phase <N>`.
- **Never Delete Original Spec Text:** When updating `docs/SPEC.md`, preserve original text and mark superseded sections with `> **[Superseded by SPEC_CORRECTIONS.md ...]**`.
- **Locked Stack (No Next.js):**
  - `client/` — React 18+, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Recharts, Framer Motion, DOMPurify, Supabase JS.
  - `server/` — Node.js, Express, TypeScript, Prisma (`5.22.0`), Supabase Auth, Zod.
- **Framework-Independent Business Logic:** All domain logic MUST live under `server/src/modules/` with zero Express `Request`/`Response` imports. Express routes are thin HTTP adapters (parse/validate with Zod → call module → send JSON).
- **Centralized Config:** Operational thresholds live in `server/config/constants.ts` (`SYSTEM_CONFIG`, `SKILL_LEVEL_RANK`); AI provider/model names live in `server/config/ai.ts` (`AI_CONFIG`).
- **One Small Phase at a Time (Learning Mode):** Backend phases and Frontend phases are strictly separated. After completing a phase, explain the created files and how to test them manually before advancing.

---

## 3. Core System Invariants
1. **Zero Client Trust:** Never send `correctIndex`, `correctIndexSnapshot`, or `explanationSnapshot` to the client while an assessment is `IN_PROGRESS`.
2. **Snapshots & Invariant D1:** Copy question text/options/answer key/explanation into `AssessmentAnswer` at quiz start. Never recalculate past completed assessments when a question is edited or retired.
3. **FULL vs MINI_RETEST Isolation:** `SkillProgress` updates and `CompetencyGap` creation/reopening happen **only** on `type = FULL` assessments. `MINI_RETEST` evaluates strictly 5 questions for its target gap only.
4. **No Sync AI at Quiz Start:** `POST /api/assessments/start` only reads `ACTIVE` and `VERIFIED` questions from PostgreSQL (`>= 96` offline seed pool works with zero API keys). AI generation creates `DRAFT` questions and requires Stage 2 Independent Solve Check before becoming `ACTIVE`.
5. **Never Log Resume Text:** Scrub PII best-effort in memory, test scrubber with unit tests, discard uploaded PDFs immediately, and never log resume contents.
6. **Randomized, Not Adaptive:** Never describe SkillSetu quizzes as "adaptive" in UI or docs.

---

## 4. Approved UI Reference Libraries & Design Standards (All UI Phases: 3, 5, 7, 10, 11, 13, 14)
When building any Frontend phase, enforce these **intentional developer-workspace UI rules** (never breaking existing routes, state, or backend/API contracts):
- **Palette & Restraint:** Dark zinc base (`bg-zinc-950`) with a single primary emerald/mint accent (`emerald-400`/`emerald-500`). Avoid glowing gradients, heavy shadows, and loud colored pill badges everywhere.
- **Background Depth:** Use a faint **radial-masked dot grid** (low opacity, fading toward the edges) plus a **very subtle static noise/grain texture** instead of flat plastic backgrounds.
- **Structured Workspace Layouts:** Prefer **asymmetric grids / split columns** over stacking standalone hero, step, and preview cards in one narrow centered column.
- **Quiet Status Indicators:** Use small status dots with clean text instead of noisy bordered badges everywhere.
- **Product-Focused Copy:** Keep text concise and functional rather than marketing/pitch copy.

Inspect and adapt **restrained, fitting** components from this owner-saved list (always stripped of rainbow/neon gradients and styled strictly to the rules above):
- `https://ui.wensity.com/`
- `https://reactbits.dev/`
- `https://magicui.design/`
- `https://www.tasteskill.dev/`
- `https://threeui.com/` *(use sparingly — only lightweight layouts/cards, no heavy 3D bloat)*
- `https://auragradients.vercel.app/` *(skip loud gradient meshes per anti-AI-slop rule; use only subtle neutral surface contrast if helpful)*

---

## 5. Workspace Commands

| Command | Purpose |
|---|---|
| `npm run dev:server` | Start Express API in watch mode (`http://localhost:4000`) |
| `npm run dev:client` | Start Vite React dev server (`http://localhost:5173`) |
| `npm run typecheck` | Type-check both `server/` and `client/` |
| `npm run build` | Compile TypeScript (`server`) and Vite bundle (`client`) |
| `npm run db:validate` | Validate `server/prisma/schema.prisma` |
| `npm run db:generate` | Generate Prisma Client |
| `npm run seed:validate` | Run Zod validation on `server/prisma/seed/*.json` |
| `npm run db:seed` | Import validated seed data (`source=SEED, status=VERIFIED`) |
