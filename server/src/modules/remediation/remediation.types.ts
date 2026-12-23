import type { ResourceSource, ResourceType, SkillLevel } from "@prisma/client";

export class RemediationError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class RemediationNotFoundError extends RemediationError {
  constructor(message = "Competency gap not found.") {
    super(404, message);
  }
}

export interface GapResourceDto {
  id: string;
  topicId: string;
  level: SkillLevel;
  type: ResourceType;
  title: string;
  content: string;
  metadata: unknown;
  source: ResourceSource;
  pinned: boolean;
  createdAt: Date;
}

export interface RemediationStore {
  competencyGap: {
    findFirst(args: any): Promise<any>;
  };
  resource: {
    findMany(args: any): Promise<any>;
    create?(args: any): Promise<any>;
  };
  aiLog?: {
    create(args: any): Promise<any>;
  };
  assessmentAnswer?: {
    findMany(args: any): Promise<any>;
  };
}
