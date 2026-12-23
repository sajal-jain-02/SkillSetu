import type {
  QuestionSource,
  QuestionStatus,
  ReportReason,
  ReportStatus,
  ResourceSource,
  ResourceType,
  SkillLevel,
} from "@prisma/client";

export class AdminError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class AdminNotFoundError extends AdminError {
  constructor(message = "Resource not found.") {
    super(message, 404);
  }
}

export class AdminConflictError extends AdminError {
  constructor(message = "Resource conflict.") {
    super(message, 409);
  }
}

export class AdminValidationError extends AdminError {
  constructor(message = "Invalid admin request.") {
    super(message, 400);
  }
}

export interface EditAndVerifyQuestionInput {
  text?: string;
  questionText?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  status?: "ACTIVE" | "VERIFIED";
  adminNote?: string;
}

export interface RetireQuestionInput {
  adminNote?: string;
}

export interface RejectReportInput {
  adminNote: string;
}

export interface ModerationQueueReportDto {
  id: string;
  userId: string;
  assessmentId: string;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  createdAt: Date;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface ModerationQueueItemDto {
  id: string;
  topicId: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: QuestionSource;
  status: QuestionStatus;
  answerCount: number;
  correctCount: number;
  accuracyPct: number | null;
  reportCount: number;
  createdAt: Date;
  updatedAt: Date;
  topic: {
    id: string;
    name: string;
    level: SkillLevel;
    skill: {
      id: string;
      name: string;
    };
  };
  reports: ModerationQueueReportDto[];
}

export interface AiLogProviderSummaryDto {
  provider: string;
  total: number;
  success: number;
  failed: number;
}

export interface AiLogSummaryDto {
  totalCalls: number;
  successCalls: number;
  failedCalls: number;
  avgLatencyMs: number;
  byProvider: AiLogProviderSummaryDto[];
}

export interface ModerationQueueResultDto {
  items: ModerationQueueItemDto[];
  aiStats: AiLogSummaryDto;
}

export interface GapHeatmapItemDto {
  topicId: string;
  topicName: string;
  skillId: string;
  skillName: string;
  level: SkillLevel;
  activeGaps: number;
  totalGaps: number;
}

export interface AdminAnalyticsDto {
  totalUsers: number;
  totalAssessments: number;
  activeQuestions: number;
  hiddenQuestions: number;
  needsReviewQuestions: number;
  draftQuestions: number;
  retiredQuestions: number;
  openReports: number;
  aiStats: AiLogSummaryDto;
  gapHeatmap: GapHeatmapItemDto[];
}

export interface CreateSkillInput {
  name: string;
  category: string;
  aliases?: string[];
}

export interface UpdateSkillInput {
  name?: string;
  category?: string;
}

export interface CreateTopicInput {
  skillId: string;
  level: SkillLevel;
  name: string;
  approved?: boolean;
}

export interface UpdateTopicInput {
  name?: string;
  level?: SkillLevel;
  approved?: boolean;
}

export interface ListAdminResourcesFilter {
  topicId?: string;
  level?: SkillLevel;
  type?: ResourceType;
}

export interface UpdateAdminResourceInput {
  pinned?: boolean;
  hidden?: boolean;
  title?: string;
  content?: string;
}

export interface CreateManualNoteInput {
  topicId: string;
  level: SkillLevel;
  title: string;
  content: string;
  pinned?: boolean;
}

export interface RefreshTopicVideosInput {
  topicId: string;
  level?: SkillLevel;
  force?: boolean;
}

export interface AdminModerationTx {
  question: {
    findUnique(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
  questionReport: {
    findUnique(args: any): Promise<any>;
    update(args: any): Promise<any>;
    updateMany(args: any): Promise<{ count: number }>;
    count(args: any): Promise<number>;
  };
}

export interface AdminModerationStore {
  $transaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
  question: {
    findMany(args: any): Promise<any[]>;
  };
  aiLog: {
    findMany(args?: any): Promise<any[]>;
  };
}

export interface AdminAnalyticsStore {
  user: { count(args?: any): Promise<number> };
  assessment: { count(args?: any): Promise<number> };
  question: {
    groupBy(args: any): Promise<Array<{ status: QuestionStatus; _count: { _all: number } }>>;
  };
  questionReport: { count(args?: any): Promise<number> };
  aiLog: { findMany(args?: any): Promise<any[]> };
  competencyGap: { findMany(args?: any): Promise<any[]> };
}

export interface AdminCurriculumStore {
  skill: {
    findMany(args?: any): Promise<any[]>;
    findUnique(args: any): Promise<any>;
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
  topic: {
    findUnique(args: any): Promise<any>;
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
}

export interface AdminResourcesStore {
  topic: {
    findUnique(args: any): Promise<any>;
    findMany(args: any): Promise<any[]>;
  };
  resource: {
    findMany(args?: any): Promise<any[]>;
    findUnique(args: any): Promise<any>;
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
    count(args: any): Promise<number>;
  };
}

export interface AdminResourceRow {
  id: string;
  topicId: string;
  level: SkillLevel;
  type: ResourceType;
  title: string;
  content: string;
  metadata: unknown;
  source: ResourceSource;
  pinned: boolean;
  hidden: boolean;
  createdAt: Date;
}
