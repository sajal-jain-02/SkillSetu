import { apiFetch } from "@/lib/api";
import type {
  AssessmentMode,
  AssessmentType,
  SkillLevel,
} from "@/lib/assessment.api";
import type { GapStatus } from "@/lib/gap.api";

export interface DashboardSkillMasteryDto {
  skillId: string;
  skillName: string;
  category: string;
  highestLevelCleared: SkillLevel | null;
  lastAssessedAt: string;
}

export interface DashboardPerformancePointDto {
  assessmentId: string;
  mode: AssessmentMode;
  type: AssessmentType;
  submittedAt: string;
  scorePct: number;
  passed: boolean;
  label: string;
}

export interface DashboardActiveGapDto {
  id: string;
  topicId: string;
  topicName: string;
  level: SkillLevel;
  skillId: string;
  skillName: string;
  status: GapStatus;
  attempts: number;
  updatedAt: string;
}

export interface DashboardSummaryDto {
  completedAssessments: number;
  skillMastery: DashboardSkillMasteryDto[];
  performanceHistory: DashboardPerformancePointDto[];
  activeGaps: DashboardActiveGapDto[];
}

export async function fetchDashboardSummary(
  token: string
): Promise<DashboardSummaryDto> {
  return apiFetch<DashboardSummaryDto>("/api/dashboard", { token });
}
