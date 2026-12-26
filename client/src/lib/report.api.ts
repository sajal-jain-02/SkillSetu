import { apiFetch } from "@/lib/api";

export type ReportReason =
  | "WRONG_ANSWER"
  | "UNCLEAR"
  | "WRONG_TOPIC"
  | "OTHER";

export type ReportStatus = "OPEN" | "ACCEPTED" | "REJECTED";

export type QuestionStatus =
  | "DRAFT"
  | "NEEDS_REVIEW"
  | "ACTIVE"
  | "VERIFIED"
  | "HIDDEN"
  | "RETIRED";

export type SkillLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  WRONG_ANSWER: "Wrong or outdated answer",
  UNCLEAR: "Unclear wording",
  WRONG_TOPIC: "Wrong topic or level",
  OTHER: "Other issue",
};

export interface QuestionReportDto {
  id: string;
  questionId: string;
  assessmentId: string;
  userId: string;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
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

export type MyReportItemDto = QuestionReportDto;

export interface SubmitReportInput {
  assessmentId: string;
  reason: ReportReason;
  comment: string;
}

export interface SubmitReportResponseDto {
  report: QuestionReportDto;
  questionStatus: QuestionStatus;
  openReportCount: number;
}

export async function submitQuestionReport(
  token: string,
  questionId: string,
  input: SubmitReportInput
): Promise<SubmitReportResponseDto> {
  return apiFetch<SubmitReportResponseDto>(
    `/api/questions/${questionId}/report`,
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

export async function fetchMyReports(
  token: string
): Promise<MyReportItemDto[]> {
  const data = await apiFetch<{ reports: MyReportItemDto[] }>(
    "/api/me/reports",
    { token }
  );
  return data.reports;
}
