import type { AssessmentMode, AssessmentType, GapStatus, SkillLevel } from "@prisma/client";

export interface DashboardSkillMasteryDto {
  skillId: string;
  skillName: string;
  category: string;
  highestLevelCleared: SkillLevel | null;
  lastAssessedAt: Date;
}

export interface DashboardPerformancePointDto {
  assessmentId: string;
  mode: AssessmentMode;
  type: AssessmentType;
  submittedAt: Date;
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
  updatedAt: Date;
}

export interface DashboardSummaryDto {
  completedAssessments: number;
  skillMastery: DashboardSkillMasteryDto[];
  performanceHistory: DashboardPerformancePointDto[];
  activeGaps: DashboardActiveGapDto[];
}

export interface DashboardStore {
  assessment: {
    findMany(args: any): Promise<any>;
  };
  skillProgress: {
    findMany(args: any): Promise<any>;
  };
  competencyGap: {
    findMany(args: any): Promise<any>;
  };
}
