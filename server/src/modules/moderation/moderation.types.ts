import type {
  QuestionStatus,
  ReportReason,
  ReportStatus,
  SkillLevel,
} from "@prisma/client";

export class ModerationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class ModerationNotFoundError extends ModerationError {
  constructor(message = "Resource not found.") {
    super(message, 404);
  }
}

export class ModerationForbiddenError extends ModerationError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403);
  }
}

export class ModerationConflictError extends ModerationError {
  constructor(message = "You have already reported this question.") {
    super(message, 409);
  }
}

export class ModerationValidationError extends ModerationError {
  constructor(message = "Invalid moderation request.") {
    super(message, 400);
  }
}

export interface SubmitReportInput {
  assessmentId: string;
  reason: ReportReason;
  comment: string;
}

export interface QuestionReportDto {
  id: string;
  questionId: string;
  assessmentId: string;
  userId: string;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  question?: {
    id: string;
    text: string;
    status: QuestionStatus;
    topic?: {
      id: string;
      name: string;
      level: SkillLevel;
      skill?: {
        id: string;
        name: string;
      };
    };
  };
}

export interface SubmitReportResult {
  report: QuestionReportDto;
  questionStatus: QuestionStatus;
  openReportCount: number;
}

export interface ModerationTx {
  question: {
    findUnique(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
  questionReport: {
    create(args: any): Promise<any>;
    count(args: any): Promise<number>;
  };
}

export interface ModerationStore {
  $transaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
  assessment: {
    findFirst(args: any): Promise<any>;
  };
  assessmentAnswer: {
    findFirst(args: any): Promise<any>;
  };
  questionReport: {
    findMany(args: any): Promise<any[]>;
  };
}
