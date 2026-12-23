import type { QuestionStatus, SkillLevel } from "@prisma/client";

export type AiProviderName = "groq" | "gemini";
export type AiTaskKind = "questions" | "solve_check" | "study_notes";

export interface ProviderSlot {
  provider: AiProviderName;
  keyIndex: number;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export interface AiInvocationResult<T> {
  data: T;
  provider: AiProviderName;
  keyIndex: number;
  model: string;
}

export interface AiLogRecordInput {
  provider: string;
  keyIndex: number;
  model: string;
  promptVersion: string;
  endpoint: string;
  latencyMs: number;
  success: boolean;
  errorDetails?: string;
}

export interface AiStore {
  aiLog: {
    create(args: { data: AiLogRecordInput }): Promise<unknown>;
  };
  question: {
    create(args: any): Promise<any>;
    update(args: any): Promise<any>;
    count(args: any): Promise<number>;
  };
  topic: {
    findFirst(args: any): Promise<any>;
    findMany(args: any): Promise<any>;
  };
  assessmentAnswer: {
    findMany(args: any): Promise<any>;
  };
  resource: {
    findMany(args: any): Promise<any>;
    create(args: any): Promise<any>;
  };
}

export interface GeneratedQuestionDraft {
  id: string;
  topicId: string;
  status: QuestionStatus;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PipelineSummary {
  requested: number;
  generated: number;
  activated: number;
  needsReview: number;
  skippedOffline: boolean;
}

export interface GenerateTopicPoolInput {
  topicId: string;
  level: SkillLevel;
  count: number;
}
