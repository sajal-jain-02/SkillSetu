import type {
  AssessmentMode,
  AssessmentStatus,
  AssessmentType,
  GapStatus,
  SkillLevel,
} from "@prisma/client";

export class ScoringError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class ScoringNotFoundError extends ScoringError {
  constructor(message = "Assessment not found.") {
    super(message, 404);
  }
}

export class ScoringConflictError extends ScoringError {
  constructor(message = "Assessment has already been finalized or is not completed.") {
    super(message, 409);
  }
}

export interface SkillScoreResultDto {
  skillId: string;
  skillName: string;
  level: SkillLevel;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean;
}

export interface QuestionReviewDto {
  answerId: string;
  questionId: string;
  questionOrder: number;
  skillId: string;
  topicId: string;
  topicName: string;
  questionText: string;
  options: string[];
  chosenIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface FlaggedGapDto {
  id: string;
  topicId: string;
  topicName: string;
  skillId: string;
  status: GapStatus;
}

export interface AssessmentResultDto {
  id: string;
  mode: AssessmentMode;
  type: AssessmentType;
  status: AssessmentStatus;
  startedAt: Date;
  submittedAt: Date;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean;
  skills: SkillScoreResultDto[];
  questions: QuestionReviewDto[];
  flaggedGaps: FlaggedGapDto[];
}

export interface LoadedScoredAssessment {
  id: string;
  userId: string;
  mode: AssessmentMode;
  type: AssessmentType;
  status: AssessmentStatus;
  startedAt: Date;
  submittedAt: Date | null;
  skills: Array<{
    id: string;
    skillId: string;
    level: SkillLevel;
    scorePct: number;
    passed: boolean;
    skill: { name: string };
  }>;
  answers: Array<{
    id: string;
    questionId: string;
    questionOrder: number;
    optionOrder: number[];
    chosenIndex: number | null;
    isCorrect: boolean | null;
    questionTextSnapshot: string;
    optionsSnapshot: string[];
    correctIndexSnapshot: number;
    explanationSnapshot: string;
    question: {
      topicId: string;
      topic: {
        name: string;
        skillId: string;
      };
    };
  }>;
}

export interface GapRecord {
  id: string;
  topicId: string;
  status: GapStatus;
  topic?: {
    name: string;
    skillId: string;
  };
}

export interface ScoringTx {
  assessment: {
    updateMany(args: any): Promise<{ count: number }>;
    findFirst(args: any): Promise<any>;
  };
  assessmentAnswer: {
    update(args: any): Promise<any>;
  };
  question: {
    update(args: any): Promise<any>;
  };
  assessmentSkill: {
    update(args: any): Promise<any>;
  };
  skillProgress: {
    findUnique(args: any): Promise<any>;
    upsert(args: any): Promise<any>;
  };
  competencyGap: {
    findMany(args: any): Promise<any>;
    findUnique(args: any): Promise<any>;
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
  };
  retestRecord: {
    create(args: any): Promise<any>;
  };
}

export interface ScoringStore {
  $transaction<T>(
    fn: (tx: any) => Promise<T>,
    options?: { maxWait?: number; timeout?: number }
  ): Promise<T>;
  assessment: ScoringTx["assessment"];
  competencyGap: {
    findMany: ScoringTx["competencyGap"]["findMany"];
  };
}
