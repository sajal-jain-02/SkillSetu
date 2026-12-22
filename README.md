# SkillSetu

> Learning intelligence platform that replaces self-rated skills with randomized, server-evaluated quizzes, topic-level micro-gap isolation, and gated study-before-retest remediation.

---

## Tech Stack (Locked)
- **Frontend (`client/`):** React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, Recharts, Framer Motion, DOMPurify
- **Backend (`server/`):** Node.js, Express, TypeScript, Prisma ORM (`5.22.0`), Supabase PostgreSQL & Auth, Zod

---

## Repository Layout

```text
skillsetu/
├── AGENTS.md                 # Rules & invariants for AI agents and contributors
├── README.md                 # Setup, Prisma/Supabase guide, and daily commands
├── client/                   # React + Vite frontend
└── server/
    ├── config/               # SYSTEM_CONFIG constants.ts & AI_CONFIG ai.ts
    ├── prisma/
    │   ├── schema.prisma     # Database schema
    │   ├── sql/              # Raw partial unique index SQL
    │   └── scripts/          # AI bank fill & admin promotion CLI scripts
    └── src/
        ├── index.ts          # Express entrypoint
        └── modules/          # Framework-independent business logic
```

---

## First-Time Setup (Step-by-Step for Supabase + Prisma)

### 1. Install Dependencies
```bash
npm install
```

### 2. Create a Free Supabase Project & `.env`
1. Create a project in [Supabase](https://supabase.com).
2. In **Project Settings → Database → Connection string**, copy **both**:
   - **Transaction Pooler (port 6543, `?pgbouncer=true`)** → `DATABASE_URL`
   - **Direct Connection (port 5432)** → `DIRECT_URL` *(required by Prisma for migrations)*
3. In **Project Settings → API / Auth**, copy:
   - Project URL → `SUPABASE_URL` & `VITE_SUPABASE_URL`
   - `anon` public key → `SUPABASE_ANON_KEY` & `VITE_SUPABASE_ANON_KEY`
   - JWT Secret (under JWT Settings) → `SUPABASE_JWT_SECRET`
4. Configure `.env` in `server/` and `client/` with those values.

### 3. Push Schema
```bash
# 1. Validate schema syntax
npm run db:validate

# 2. Create & apply the initial Prisma migration
npm run db:migrate --workspace=server -- --name init

# 3. Apply the partial unique index for 1 IN_PROGRESS assessment per user
# Run server/prisma/sql/in_progress_unique_index.sql in Supabase SQL Editor (or psql)
```

### 4. Inspect Data Visually with Prisma Studio
```bash
npx prisma studio --schema=server/prisma/schema.prisma
```

---

## Useful Commands
- `npm run typecheck` — Type-check server and client
- `npm run build` — Production build check for both workspaces
- `npm run dev:server` — Start Express server on port `4000`
- `npm run dev:client` — Start Vite frontend on port `5173`
- `npm run bank:fill --workspace=server -- --target=8` — Populate verified AI questions across topics
- `npm run admin:promote --workspace=server -- <email>` — Grant Admin Portal access (`/admin`)
