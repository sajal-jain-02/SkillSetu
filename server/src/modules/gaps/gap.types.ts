import type { GapStatus, SkillLevel } from "@prisma/client";

export class GapError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class GapNotFoundError extends GapError {
  constructor(message = "Competency gap not found.") {
    super(404, message);
  }
}

export class GapStateConflictError extends GapError {
  constructor(
    message = "Cleared gaps can only be reopened by a full assessment."
  ) {
    super(409, message);
  }
}

export class GapStudyGateError extends GapError {
  constructor(
    message = "You must confirm studying the remediation material before taking a mini-retest."
  ) {
    super(403, message);
  }
}

export interface RetestHistoryItemDto {
  id: string;
  assessmentId: string;
  scorePct: number;
  passed: boolean;
  takenAt: Date;
}

export interface GapListItemDto {
  id: string;
  topicId: string;
  topicName: string;
  level: SkillLevel;
  skillId: string;
  skillName: string;
  status: GapStatus;
  attempts: number;
  studiedAt: Date | null;
  clearedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  retestCount: number;
  retests: RetestHistoryItemDto[];
}

export interface PersistedGapRow {
  id: string;
  topicId: string;
  status: GapStatus;
  attempts: number;
  studiedAt: Date | null;
  clearedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  topic: {
    id: string;
    name: string;
    level: SkillLevel;
    skillId: string;
    skill: { name: string };
  };
  retests: RetestHistoryItemDto[];
}

export interface GapStore {
  competencyGap: {
    findMany(args: any): Promise<any>;
    findFirst(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
  assessment: {
    findFirst(args: any): Promise<any>;
    create(args: any): Promise<any>;
  };
  assessmentAnswer: {
    findMany(args: any): Promise<any>;
  };
  question: {
    findMany(args: any): Promise<any>;
  };
}
