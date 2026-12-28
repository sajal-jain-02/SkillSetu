import type { SkillLevel } from "@prisma/client";
import { computeRoleReadiness } from "./role-readiness.engine";
import {
  RoleNotFoundError,
  RoleValidationError,
  type CreateTargetRoleInput,
  type PredefinedRoleDto,
  type RoleReadinessDto,
  type RoleStore,
  type TargetRoleDto,
} from "./role.types";

const TARGET_ROLE_INCLUDE = {
  skills: {
    include: {
      skill: { select: { name: true } },
    },
  },
};

function isRetryableTxError(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("code" in err)) {
    return false;
  }
  const code = (err as { code?: unknown }).code;
  return code === "P2002" || code === "P2034";
}

async function runRoleTransactionWithRetry<T>(
  store: Pick<RoleStore, "$transaction">,
  fn: (tx: any) => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await store.$transaction(fn);
    } catch (err) {
      if (attempt < maxAttempts && isRetryableTxError(err)) {
        continue;
      }
      throw err;
    }
  }
}

function mapTargetRole(row: any): TargetRoleDto {
  return {
    id: row.id,
    source: row.source,
    jobRoleId: row.jobRoleId ?? null,
    name: row.name,
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    skills: (row.skills ?? []).map((s: any) => ({
      skillId: s.skillId,
      skillName: s.skill?.name ?? "Skill",
      targetLevel: s.targetLevel,
    })),
  };
}

/**
 * Lists predefined JobRoles and their RoleSkill mappings from PostgreSQL (D5).
 */
export async function listPredefinedRoles(
  store: Pick<RoleStore, "jobRole">
): Promise<PredefinedRoleDto[]> {
  const rows = await store.jobRole.findMany({
    orderBy: { name: "asc" },
    include: {
      skills: {
        include: {
          skill: { select: { name: true, category: true } },
        },
      },
    },
  });

  return rows.map((row: any) => ({
    id: row.id,
    title: row.title ?? row.name ?? "Role",
    description: row.description,
    skills: (row.skills ?? []).map((rs: any) => ({
      skillId: rs.skillId,
      skillName: rs.skill?.name ?? "Skill",
      category: rs.skill?.category ?? "General",
      minLevel: rs.minLevel,
    })),
  }));
}

/**
 * Saves a TargetRole (`PREDEFINED` or `JD`) in the user's saved history ("like chats")
 * and marks it as the active target inside `$transaction` without deleting prior saved targets.
 */
export async function createTargetRole(
  store: RoleStore,
  userId: string,
  input: CreateTargetRoleInput
): Promise<TargetRoleDto> {
  let resolvedName = (input.name ?? "").trim();
  let resolvedJobRoleId: string | null = null;
  let skillEntries: Array<{ skillId: string; targetLevel: SkillLevel }> = [];

  if (input.source === "PREDEFINED") {
    if (!input.jobRoleId) {
      throw new RoleValidationError(
        "jobRoleId is required when source is PREDEFINED."
      );
    }

    const jobRole = await store.jobRole.findFirst({
      where: { id: input.jobRoleId },
      include: {
        skills: { select: { skillId: true, minLevel: true } },
      },
    });
    if (!jobRole) {
      throw new RoleNotFoundError("Predefined job role not found.");
    }

    resolvedJobRoleId = jobRole.id;
    resolvedName = resolvedName || jobRole.title || jobRole.name;

    if (input.skills && input.skills.length > 0) {
      const minBySkill = new Map<string, SkillLevel>(
        (jobRole.skills ?? []).map((rs: any) => [rs.skillId, rs.minLevel])
      );
      skillEntries = input.skills.map((s) => ({
        skillId: s.skillId,
        targetLevel:
          s.targetLevel ?? minBySkill.get(s.skillId) ?? "INTERMEDIATE",
      }));
    } else {
      skillEntries = (jobRole.skills ?? []).map((rs: any) => ({
        skillId: rs.skillId,
        targetLevel: rs.minLevel as SkillLevel,
      }));
    }
  } else {
    if (!resolvedName) {
      resolvedName = `Custom JD - ${new Date().toISOString().slice(0, 10)}`;
    }
    skillEntries = (input.skills ?? []).map((s) => ({
      skillId: s.skillId,
      targetLevel: s.targetLevel ?? "INTERMEDIATE",
    }));
  }

  // Deduplicate skillIds while preserving first targetLevel
  const deduped = Array.from(
    new Map(skillEntries.map((s) => [s.skillId, s])).values()
  );

  if (deduped.length > 0) {
    const validSkills = await store.skill.findMany({
      where: { id: { in: deduped.map((s) => s.skillId) } },
      select: { id: true },
    });
    if (validSkills.length !== deduped.length) {
      throw new RoleValidationError("One or more selected skillIds do not exist.");
    }
  }

  const created = await runRoleTransactionWithRetry(store, async (tx: any) => {
    await tx.targetRole.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    const createdRow = await tx.targetRole.create({
      data: {
        userId,
        source: input.source,
        jobRoleId: resolvedJobRoleId,
        name: resolvedName,
        isActive: true,
        skills: {
          create: deduped.map((s) => ({
            skillId: s.skillId,
            targetLevel: s.targetLevel,
          })),
        },
      },
      include: TARGET_ROLE_INCLUDE,
    });

    await tx.targetRole.updateMany({
      where: { userId, isActive: true, id: { not: createdRow.id } },
      data: { isActive: false },
    });

    return createdRow;
  });

  return mapTargetRole(created);
}

/**
 * Lists all saved TargetRoles for `userId` (active first, then newest).
 */
export async function listUserTargetRoles(
  store: Pick<RoleStore, "targetRole">,
  userId: string
): Promise<TargetRoleDto[]> {
  const rows = await store.targetRole.findMany({
    where: { userId },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: TARGET_ROLE_INCLUDE,
  });

  return rows.map(mapTargetRole);
}

/**
 * Switches which saved TargetRole is active for Role Readiness without mutating `createdAt`.
 */
export async function activateTargetRole(
  store: RoleStore,
  userId: string,
  targetRoleId: string
): Promise<TargetRoleDto> {
  const updated = await runRoleTransactionWithRetry(store, async (tx: any) => {
    const existing = await tx.targetRole.findFirst({
      where: { id: targetRoleId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new RoleNotFoundError();
    }

    await tx.targetRole.updateMany({
      where: { userId, isActive: true, id: { not: targetRoleId } },
      data: { isActive: false },
    });

    const updatedRow = await tx.targetRole.update({
      where: { id: targetRoleId },
      data: { isActive: true },
      include: TARGET_ROLE_INCLUDE,
    });

    await tx.targetRole.updateMany({
      where: { userId, isActive: true, id: { not: targetRoleId } },
      data: { isActive: false },
    });

    return updatedRow;
  });

  return mapTargetRole(updated);
}

/**
 * Computes Role Readiness for the learner's active TargetRole (or latest saved).
 */
export async function getUserRoleReadiness(
  store: Pick<RoleStore, "targetRole" | "skillProgress">,
  userId: string
): Promise<RoleReadinessDto> {
  const [activeOrLatest, progressRows] = await Promise.all([
    store.targetRole.findFirst({
      where: { userId },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      include: TARGET_ROLE_INCLUDE,
    }),
    store.skillProgress.findMany({
      where: { userId },
      select: { skillId: true, highestLevelCleared: true },
    }),
  ]);

  if (!activeOrLatest) {
    return computeRoleReadiness(null, new Map());
  }

  const clearedBySkillId = new Map<string, SkillLevel | null>(
    progressRows.map((p: any) => [p.skillId, p.highestLevelCleared ?? null])
  );

  return computeRoleReadiness(mapTargetRole(activeOrLatest), clearedBySkillId);
}
