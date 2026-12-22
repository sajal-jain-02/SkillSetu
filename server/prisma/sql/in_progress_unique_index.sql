-- Enforce at most one IN_PROGRESS assessment per user (§A5).
-- Apply alongside the initial Prisma migration against PostgreSQL / Supabase.
CREATE UNIQUE INDEX IF NOT EXISTS "Assessment_one_in_progress_per_user"
ON "Assessment" ("userId")
WHERE "status" = 'IN_PROGRESS';
