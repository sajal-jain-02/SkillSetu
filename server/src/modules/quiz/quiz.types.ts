import type {
  AssessmentMode,
  AssessmentStatus,
  AssessmentType,
  QuestionStatus,
  SkillLevel,
} from "@prisma/client";

export type { SkillLevel };

export class QuizError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class ActiveAssessmentConflictError extends QuizError {
  readonly activeAssessmentId: string;

  constructor(activeAssessmentId: string) {
    super(
      "You already have an assessment in progress. Resume or abandon it before starting a new one.",
      409
    );
    this.activeAssessmentId = activeAssessmentId;
  }
}

export class AssessmentNotFoundError extends QuizError {
  constructor(message = "Assessment not found.") {
    super(message, 404);
  }
}

export class AssessmentStateError extends QuizError {
  constructor(message = "Assessment is no longer in progress.") {
    super(message, 409);
  }
}

export class InsufficientQuestionsError extends QuizError {
  constructor(message = "No eligible questions available for the selected skills.") {
    super(message, 400);
  }
}

export class InvalidSkillSelectionError extends QuizError {
  constructor(message: string) {
    super(message, 400);
  }
}

export interface StartAssessmentSkillInput {
  skillId: string;
  level: SkillLevel;
}

export interface StartAssessmentInput {
  mode: AssessmentMode;
  skills: StartAssessmentSkillInput[];
}

export interface ActiveQuestionDto {
  questionId: string;
  questionOrder: number;
  skillId: string;
  topicId: string;
  topicName: string;
  level: SkillLevel;
  text: string;
  options: string[]; // Visually shuffled options only; never contains correctIndex
  chosenIndex: number | null;
}

export interface ActiveAssessmentSkillDto {
  skillId: string;
  skillName: string;
  level: SkillLevel;
}

export interface ActiveAssessmentDto {
  id: string;
  mode: AssessmentMode;
  type: AssessmentType;
  status: AssessmentStatus;
  startedAt: Date;
  skills: ActiveAssessmentSkillDto[];
  questions: ActiveQuestionDto[];
}

export interface SkillCatalogTopicDto {
  id: string;
  level: SkillLevel;
  name: string;
}

export interface SkillCatalogItemDto {
  id: string;
  name: string;
  category: string;
  aliases: string[];
  topics: SkillCatalogTopicDto[];
}

export interface QuizTopicRecord {
  id: string;
  skillId: string;
  level: SkillLevel;
  name: string;
}

export interface QuizQuestionRecord {
  id: string;
  topicId: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  status: QuestionStatus;
}

export interface CompletedAnswerHistoryRecord {
  questionId: string;
  question: { topicId: string };
  assessment: { submittedAt: Date | null };
}

export interface PersistedAssessmentRecord {
  id: string;
  mode: AssessmentMode;
  type: AssessmentType;
  status: AssessmentStatus;
  startedAt: Date;
  skills: Array<{
    skillId: string;
    level: SkillLevel;
    skill: { name: string };
  }>;
  answers: Array<{
    questionId: string;
    questionOrder: number;
    optionOrder: number[];
    chosenIndex: number | null;
    questionTextSnapshot: string;
    question: {
      topicId: string;
      topic: {
        name: string;
        skillId: string;
        level: SkillLevel;
      };
    };
  }>;
}

export interface QuizStore {
  skill: {
    findMany(args: any): Promise<any>;
  };
  topic: {
    findMany(args: any): Promise<any>;
  };
  question: {
    findMany(args: any): Promise<any>;
  };
  assessmentAnswer: {
    findMany(args: any): Promise<any>;
    updateMany(args: any): Promise<{ count: number }>;
  };
  assessment: {
    findFirst(args: any): Promise<any>;
    create(args: any): Promise<any>;
    updateMany(args: any): Promise<{ count: number }>;
  };
}
