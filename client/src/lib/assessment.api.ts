import { apiFetch } from "@/lib/api";

export type SkillLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type AssessmentMode = "SINGLE" | "ALL_IN_ONE";
export type AssessmentType = "FULL" | "MINI_RETEST";
export type AssessmentStatus = "IN_PROGRESS" | "COMPLETED" | "ABANDONED";

export const ALL_IN_ONE_MAX_SKILLS = 4;
export const PASS_LEVEL_PERCENTAGE = 75;

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};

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

export interface ActiveAssessmentQuestionDto {
  questionId: string;
  questionOrder: number;
  topicId: string;
  topicName: string;
  skillId: string;
  level: SkillLevel;
  text: string;
  options: string[];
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
  status: "IN_PROGRESS";
  startedAt: string;
  skills: ActiveAssessmentSkillDto[];
  questions: ActiveAssessmentQuestionDto[];
}

export interface StartAssessmentInput {
  mode: AssessmentMode;
  skills: Array<{
    skillId: string;
    level: SkillLevel;
  }>;
}

export interface AssessmentResultSkillDto {
  skillId: string;
  skillName: string;
  level: SkillLevel;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean;
}

export interface QuestionReviewDto {
  questionId: string;
  questionOrder: number;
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
  status: "SUSPECTED" | "LEARNING" | "CLEARED";
}

export interface AssessmentResultDto {
  id: string;
  mode: AssessmentMode;
  type: AssessmentType;
  status: "COMPLETED";
  startedAt: string;
  submittedAt: string;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean;
  skills: AssessmentResultSkillDto[];
  questions: QuestionReviewDto[];
  flaggedGaps: FlaggedGapDto[];
}

const CLIENT_SKILLS_CACHE_TTL_MS = 5 * 60 * 1000;
let clientSkillsCache: {
  items: SkillCatalogItemDto[];
  expiresAt: number;
} | null = null;
let clientSkillsInFlight: Promise<SkillCatalogItemDto[]> | null = null;

export async function fetchSkillsCatalog(
  token: string
): Promise<SkillCatalogItemDto[]> {
  if (clientSkillsCache && Date.now() < clientSkillsCache.expiresAt) {
    return clientSkillsCache.items;
  }
  if (clientSkillsInFlight) {
    return clientSkillsInFlight;
  }

  clientSkillsInFlight = apiFetch<{ skills: SkillCatalogItemDto[] }>("/api/skills", {
    token,
  })
    .then((data) => {
      clientSkillsCache = {
        items: data.skills,
        expiresAt: Date.now() + CLIENT_SKILLS_CACHE_TTL_MS,
      };
      return data.skills;
    })
    .finally(() => {
      clientSkillsInFlight = null;
    });

  return clientSkillsInFlight;
}

export async function fetchActiveAssessment(
  token: string
): Promise<ActiveAssessmentDto | null> {
  const data = await apiFetch<{ assessment: ActiveAssessmentDto | null }>(
    "/api/assessments/active",
    { token }
  );
  return data.assessment;
}

export async function startAssessment(
  token: string,
  input: StartAssessmentInput
): Promise<ActiveAssessmentDto> {
  const data = await apiFetch<{ assessment: ActiveAssessmentDto }>(
    "/api/assessments/start",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.assessment;
}

export async function saveDraftAnswer(
  token: string,
  assessmentId: string,
  questionId: string,
  chosenIndex: number | null
): Promise<{ questionId: string; chosenIndex: number | null }> {
  const data = await apiFetch<{
    answer: { questionId: string; chosenIndex: number | null };
  }>(`/api/assessments/${assessmentId}/answer`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ questionId, chosenIndex }),
  });
  return data.answer;
}

export async function abandonAssessment(
  token: string,
  assessmentId: string
): Promise<{ id: string; status: string }> {
  return apiFetch<{ id: string; status: string }>(
    `/api/assessments/${assessmentId}/abandon`,
    {
      method: "POST",
      token,
    }
  );
}

export async function submitAssessment(
  token: string,
  assessmentId: string
): Promise<AssessmentResultDto> {
  return apiFetch<AssessmentResultDto>(
    `/api/assessments/${assessmentId}/submit`,
    {
      method: "POST",
      token,
    }
  );
}

export async function fetchAssessmentResult(
  token: string,
  assessmentId: string
): Promise<AssessmentResultDto> {
  return apiFetch<AssessmentResultDto>(
    `/api/assessments/${assessmentId}/result`,
    {
      token,
    }
  );
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
