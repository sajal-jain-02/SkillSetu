import { SYSTEM_CONFIG } from "../../../config/constants";
import type {
  DashboardActiveGapDto,
  DashboardPerformancePointDto,
  DashboardSkillMasteryDto,
  DashboardStore,
  DashboardSummaryDto,
} from "./dashboard.types";

interface CompletedAssessmentRow {
  id: string;
  mode: "SINGLE" | "ALL_IN_ONE";
  type: "FULL" | "MINI_RETEST";
  submittedAt: Date | null;
  skills: Array<{
    skill: { name: string };
  }>;
  answers: Array<{
    isCorrect: boolean | null;
  }>;
}

interface SkillProgressRow {
  skillId: string;
  highestLevelCleared: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | null;
  lastAssessedAt: Date;
  skill: {
    name: string;
    category: string;
  };
}

interface ActiveGapRow {
  id: string;
  topicId: string;
  status: "SUSPECTED" | "LEARNING" | "CLEARED";
  attempts: number;
  updatedAt: Date;
  topic: {
    name: string;
    level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
    skillId: string;
    skill: { name: string };
  };
}

/**
 * Aggregates read-only learner progression metrics for Screen 6 from PostgreSQL:
 * completed assessment history, SkillProgress mastery tiers, and active gaps.
 */
export async function getDashboardSummary(
  store: DashboardStore,
  userId: string
): Promise<DashboardSummaryDto> {
  const [completedRows, progressRows, gapRows]: [
    CompletedAssessmentRow[],
    SkillProgressRow[],
    ActiveGapRow[],
  ] = await Promise.all([
    store.assessment.findMany({
      where: { userId, status: "COMPLETED", submittedAt: { not: null } },
      orderBy: { submittedAt: "asc" },
      select: {
        id: true,
        mode: true,
        type: true,
        submittedAt: true,
        skills: {
          select: {
            skill: { select: { name: true } },
          },
        },
        answers: {
          select: { isCorrect: true },
        },
      },
    }),
    store.skillProgress.findMany({
      where: { userId },
      orderBy: { lastAssessedAt: "desc" },
      select: {
        skillId: true,
        highestLevelCleared: true,
        lastAssessedAt: true,
        skill: { select: { name: true, category: true } },
      },
    }),
    store.competencyGap.findMany({
      where: { userId, status: { in: ["SUSPECTED", "LEARNING"] } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        topicId: true,
        status: true,
        attempts: true,
        updatedAt: true,
        topic: {
          select: {
            name: true,
            level: true,
            skillId: true,
            skill: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const performanceHistory: DashboardPerformancePointDto[] = completedRows.map(
    (row, idx) => {
      const total = row.answers.length;
      const correct = row.answers.filter((a) => a.isCorrect === true).length;
      const scorePct =
        total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;
      const passed =
        total > 0 &&
        (correct / total) * 100 >= SYSTEM_CONFIG.PASS_LEVEL_PERCENTAGE;
      const primarySkill = row.skills[0]?.skill.name ?? "Diagnostic";
      const label =
        row.skills.length > 1
          ? `#${idx + 1} ${primarySkill} +${row.skills.length - 1}`
          : `#${idx + 1} ${primarySkill}`;

      return {
        assessmentId: row.id,
        mode: row.mode,
        type: row.type,
        submittedAt: row.submittedAt ?? new Date(),
        scorePct,
        passed,
        label,
      };
    }
  );

  const skillMastery: DashboardSkillMasteryDto[] = progressRows.map((row) => ({
    skillId: row.skillId,
    skillName: row.skill.name,
    category: row.skill.category,
    highestLevelCleared: row.highestLevelCleared,
    lastAssessedAt: row.lastAssessedAt,
  }));

  const activeGaps: DashboardActiveGapDto[] = gapRows.map((row) => ({
    id: row.id,
    topicId: row.topicId,
    topicName: row.topic.name,
    level: row.topic.level,
    skillId: row.topic.skillId,
    skillName: row.topic.skill.name,
    status: row.status,
    attempts: row.attempts,
    updatedAt: row.updatedAt,
  }));

  return {
    completedAssessments: completedRows.length,
    skillMastery,
    performanceHistory,
    activeGaps,
  };
}
