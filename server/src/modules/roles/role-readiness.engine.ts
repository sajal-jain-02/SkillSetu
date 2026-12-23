import type { SkillLevel } from "@prisma/client";
import { SKILL_LEVEL_RANK } from "../../../config/constants";
import type {
  ReadinessSkillBreakdownDto,
  RoleReadinessDto,
  TargetRoleDto,
} from "./role.types";

export interface ReadinessSkillInput {
  skillId: string;
  skillName: string;
  targetLevel: SkillLevel;
}

/**
 * Computes Role Readiness per `SPEC_CORRECTIONS.md` §B7 & §B8:
 * - Numeric rank map: BEGINNER = 1, INTERMEDIATE = 2, ADVANCED = 3
 * - Empty role (0 skills) returns `0%` (never divides by zero)
 * - Formula: `Math.round(100 * sum(min(C_j, T_j)) / sum(T_j))`
 */
export function computeRoleReadiness(
  targetRole: TargetRoleDto | null,
  clearedBySkillId: Map<string, SkillLevel | null>
): RoleReadinessDto {
  if (!targetRole || targetRole.skills.length === 0) {
    return {
      targetRole,
      readinessPct: 0,
      skills: [],
    };
  }

  let numerator = 0;
  let denominator = 0;
  const breakdown: ReadinessSkillBreakdownDto[] = [];

  for (const reqSkill of targetRole.skills) {
    const clearedLevel = clearedBySkillId.get(reqSkill.skillId) ?? null;
    const targetRank = SKILL_LEVEL_RANK[reqSkill.targetLevel];
    const clearedRank = clearedLevel ? SKILL_LEVEL_RANK[clearedLevel] : 0;

    numerator += Math.min(clearedRank, targetRank);
    denominator += targetRank;

    breakdown.push({
      skillId: reqSkill.skillId,
      skillName: reqSkill.skillName,
      targetLevel: reqSkill.targetLevel,
      clearedLevel,
      targetRank,
      clearedRank,
      met: clearedRank >= targetRank,
    });
  }

  const readinessPct =
    denominator > 0 ? Math.round((100 * numerator) / denominator) : 0;

  return {
    targetRole,
    readinessPct,
    skills: breakdown,
  };
}
