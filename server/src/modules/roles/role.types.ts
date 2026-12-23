import type { SkillLevel, TargetRoleSource } from "@prisma/client";

export class RoleError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class RoleNotFoundError extends RoleError {
  constructor(message = "Target role or job role not found.") {
    super(404, message);
  }
}

export class RoleValidationError extends RoleError {
  constructor(message: string) {
    super(400, message);
  }
}

export interface PredefinedRoleSkillDto {
  skillId: string;
  skillName: string;
  category: string;
  minLevel: SkillLevel;
}

export interface PredefinedRoleDto {
  id: string;
  title: string;
  description: string;
  skills: PredefinedRoleSkillDto[];
}

export interface TargetRoleSkillDto {
  skillId: string;
  skillName: string;
  targetLevel: SkillLevel;
}

export interface TargetRoleDto {
  id: string;
  source: TargetRoleSource;
  jobRoleId: string | null;
  name: string;
  isActive: boolean;
  createdAt: Date;
  skills: TargetRoleSkillDto[];
}

export interface ReadinessSkillBreakdownDto {
  skillId: string;
  skillName: string;
  targetLevel: SkillLevel;
  clearedLevel: SkillLevel | null;
  targetRank: number;
  clearedRank: number;
  met: boolean;
}

export interface RoleReadinessDto {
  targetRole: TargetRoleDto | null;
  readinessPct: number;
  skills: ReadinessSkillBreakdownDto[];
}

export interface CreateTargetRoleInput {
  source: TargetRoleSource;
  jobRoleId?: string;
  name?: string;
  skills?: Array<{
    skillId: string;
    targetLevel?: SkillLevel;
  }>;
}

export interface RoleStore {
  $transaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
  jobRole: {
    findMany(args: any): Promise<any>;
    findFirst(args: any): Promise<any>;
  };
  skill: {
    findMany(args: any): Promise<any>;
  };
  targetRole: {
    findMany(args: any): Promise<any>;
    findFirst(args: any): Promise<any>;
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
    updateMany(args: any): Promise<any>;
  };
  skillProgress: {
    findMany(args: any): Promise<any>;
  };
}
