import type { SkillLevel } from "@prisma/client";
import type { AiStore } from "../ai/ai.types";
import type { RoleStore } from "../roles/role.types";

export class IngestionError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class InvalidPdfError extends IngestionError {
  constructor(message = "Invalid PDF file. Expected a %PDF- header under 5MB.") {
    super(400, message);
  }
}

export class IngestionValidationError extends IngestionError {
  constructor(message: string) {
    super(400, message);
  }
}

export class ServiceUnavailableError extends IngestionError {
  constructor(message = "This service is currently unavailable.") {
    super(503, message);
  }
}

export interface MatchedSkillItemDto {
  skillId: string;
  skillName: string;
  category: string;
  suggestedLevel: SkillLevel;
  label?: "AI suggestion";
}

export interface JdAnalysisResultDto {
  targetRoleId: string | null;
  roleTitle: string;
  whatTheyAsk: string;
  needs: string[];
  prepPlan: string[];
  matchedSkills: MatchedSkillItemDto[];
  unmatchedKeywords: string[];
}

export interface ResumeAnalysisResultDto {
  profileSummary: string;
  needs: string[];
  prepPlan: string[];
  suggestedSkills: MatchedSkillItemDto[];
  unmatchedKeywords: string[];
}

export interface IngestionStore extends Pick<AiStore, "aiLog">, RoleStore {
  skill: {
    findMany(args: any): Promise<any>;
  };
}
