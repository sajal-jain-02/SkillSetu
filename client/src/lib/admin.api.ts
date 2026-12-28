import { apiFetch } from "@/lib/api";
import type {
  QuestionStatus,
  ReportReason,
  ReportStatus,
  SkillLevel,
} from "@/lib/report.api";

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

export interface ModerationQueueReportDto {
  id: string;
  userId: string;
  assessmentId: string;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  createdAt: string;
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
  source: "SEED" | "MANUAL" | "AI";
  status: QuestionStatus;
  answerCount: number;
  correctCount: number;
  accuracyPct: number | null;
  reportCount: number;
  createdAt: string;
  updatedAt: string;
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

export interface ModerationQueueResponseDto {
  items: ModerationQueueItemDto[];
  aiStats: AiLogSummaryDto;
}

export interface EditAndVerifyQuestionInput {
  text?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  status?: "ACTIVE" | "VERIFIED";
  adminNote?: string;
}

export interface GenerateBatchQuestionsInput {
  topicId: string;
  level?: SkillLevel;
  count: number;
}

export interface GenerateBatchQuestionsResponseDto {
  summary: {
    requested: number;
    generated: number;
    activated: number;
    needsReview: number;
    skippedOffline: boolean;
  };
}

export interface AdminTopicDto {
  id: string;
  skillId: string;
  level: SkillLevel;
  name: string;
  approved: boolean;
  createdAt: string;
}

export interface AdminSkillDto {
  id: string;
  name: string;
  category: string;
  aliases: string[];
  createdAt: string;
  topics: AdminTopicDto[];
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

export type ResourceType = "NOTES" | "VIDEO";
export type ResourceSource = "MANUAL" | "AI" | "YOUTUBE";

export interface AdminResourceDto {
  id: string;
  topicId: string;
  level: SkillLevel;
  type: ResourceType;
  title: string;
  content: string;
  metadata: {
    channelTitle?: string;
    [key: string]: unknown;
  } | null;
  source: ResourceSource;
  pinned: boolean;
  hidden: boolean;
  createdAt: string;
  topic?: {
    id: string;
    name: string;
    level: SkillLevel;
    skill: {
      id: string;
      name: string;
    };
  };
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

export interface RefreshTopicVideosResponseDto {
  summary: {
    skipped: boolean;
    reason?: string;
    topicsProcessed: number;
    topicsSkipped: number;
    videosCached: number;
  };
}

export async function fetchAdminAnalytics(
  token: string
): Promise<AdminAnalyticsDto> {
  return apiFetch<AdminAnalyticsDto>("/api/admin/analytics", { token });
}

export async function fetchModerationQueue(
  token: string
): Promise<ModerationQueueResponseDto> {
  return apiFetch<ModerationQueueResponseDto>("/api/admin/moderation/queue", {
    token,
  });
}

export async function editAndVerifyQuestion(
  token: string,
  questionId: string,
  input: EditAndVerifyQuestionInput
): Promise<unknown> {
  return apiFetch(`/api/admin/questions/${questionId}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export async function retireQuestion(
  token: string,
  questionId: string,
  adminNote?: string
): Promise<unknown> {
  return apiFetch(`/api/admin/questions/${questionId}/retire`, {
    method: "POST",
    token,
    body: JSON.stringify(adminNote ? { adminNote } : {}),
  });
}

export async function rejectReport(
  token: string,
  reportId: string,
  adminNote: string
): Promise<unknown> {
  return apiFetch(`/api/admin/reports/${reportId}/reject`, {
    method: "POST",
    token,
    body: JSON.stringify({ adminNote }),
  });
}

export async function generateQuestionsBatch(
  token: string,
  input: GenerateBatchQuestionsInput
): Promise<GenerateBatchQuestionsResponseDto> {
  return apiFetch<GenerateBatchQuestionsResponseDto>(
    "/api/admin/questions/generate",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

export async function fetchAdminCurriculum(
  token: string
): Promise<AdminSkillDto[]> {
  const data = await apiFetch<{ skills: AdminSkillDto[] }>(
    "/api/admin/curriculum",
    { token }
  );
  return data.skills;
}

export async function createAdminSkill(
  token: string,
  input: CreateSkillInput
): Promise<AdminSkillDto> {
  const data = await apiFetch<{ skill: AdminSkillDto }>("/api/admin/skills", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
  return data.skill;
}

export async function updateAdminSkill(
  token: string,
  skillId: string,
  input: UpdateSkillInput
): Promise<AdminSkillDto> {
  const data = await apiFetch<{ skill: AdminSkillDto }>(
    `/api/admin/skills/${skillId}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.skill;
}

export async function addSkillAlias(
  token: string,
  skillId: string,
  alias: string
): Promise<AdminSkillDto> {
  const data = await apiFetch<{ skill: AdminSkillDto }>(
    `/api/admin/skills/${skillId}/aliases`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ alias }),
    }
  );
  return data.skill;
}

export async function removeSkillAlias(
  token: string,
  skillId: string,
  alias: string
): Promise<AdminSkillDto> {
  const data = await apiFetch<{ skill: AdminSkillDto }>(
    `/api/admin/skills/${skillId}/aliases?alias=${encodeURIComponent(alias)}`,
    {
      method: "DELETE",
      token,
    }
  );
  return data.skill;
}

export async function createAdminTopic(
  token: string,
  input: CreateTopicInput
): Promise<AdminTopicDto> {
  const data = await apiFetch<{ topic: AdminTopicDto }>("/api/admin/topics", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
  return data.topic;
}

export async function updateAdminTopic(
  token: string,
  topicId: string,
  input: UpdateTopicInput
): Promise<AdminTopicDto> {
  const data = await apiFetch<{ topic: AdminTopicDto }>(
    `/api/admin/topics/${topicId}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.topic;
}

export async function fetchAdminResources(
  token: string,
  filters: ListAdminResourcesFilter = {}
): Promise<AdminResourceDto[]> {
  const params = new URLSearchParams();
  if (filters.topicId) params.set("topicId", filters.topicId);
  if (filters.level) params.set("level", filters.level);
  if (filters.type) params.set("type", filters.type);
  const query = params.toString();
  const data = await apiFetch<{ resources: AdminResourceDto[] }>(
    `/api/admin/resources${query ? `?${query}` : ""}`,
    { token }
  );
  return data.resources;
}

export async function updateAdminResource(
  token: string,
  resourceId: string,
  input: UpdateAdminResourceInput
): Promise<AdminResourceDto> {
  const data = await apiFetch<{ resource: AdminResourceDto }>(
    `/api/admin/resources/${resourceId}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.resource;
}

export async function createManualNote(
  token: string,
  input: CreateManualNoteInput
): Promise<AdminResourceDto> {
  const data = await apiFetch<{ resource: AdminResourceDto }>(
    "/api/admin/resources/notes",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.resource;
}

export async function refreshTopicVideos(
  token: string,
  input: RefreshTopicVideosInput
): Promise<RefreshTopicVideosResponseDto> {
  return apiFetch<RefreshTopicVideosResponseDto>(
    "/api/admin/resources/videos/refresh",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

export interface AdminUserListItemDto {
  id: string;
  name: string;
  email: string;
  role: "LEARNER" | "ADMIN";
  createdAt: string;
  totalExams: number;
  passedExams: number;
  failedExams: number;
  inProgressExams: number;
  pendingGaps: number;
  clearedGaps: number;
}

export interface AdminUserListResponseDto {
  users: AdminUserListItemDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminUserAssessmentDto {
  id: string;
  type: "FULL" | "MINI_RETEST";
  mode: "SINGLE" | "ALL_IN_ONE";
  status: "IN_PROGRESS" | "COMPLETED" | "ABANDONED";
  startedAt: string;
  submittedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean | null;
  skills: Array<{
    skillName: string;
    level: SkillLevel;
    scorePct: number;
    passed: boolean;
  }>;
  retestTopic: {
    topicName: string;
    skillName: string;
    level: SkillLevel;
  } | null;
}

export interface AdminUserProfileDto {
  user: {
    id: string;
    name: string;
    email: string;
    role: "LEARNER" | "ADMIN";
    createdAt: string;
  };
  summary: {
    totalExams: number;
    completedExams: number;
    passedExams: number;
    failedExams: number;
    inProgressExams: number;
    abandonedExams: number;
    averageScorePct: number | null;
    pendingGaps: number;
    clearedGaps: number;
  };
  assessments: AdminUserAssessmentDto[];
  skillProgress: Array<{
    skillId: string;
    skillName: string;
    category: string;
    highestLevelCleared: SkillLevel | null;
    lastAssessedAt: string;
  }>;
  gaps: Array<{
    id: string;
    topicName: string;
    skillName: string;
    level: SkillLevel;
    status: "SUSPECTED" | "LEARNING" | "CLEARED";
    attempts: number;
    retestCount: number;
    studiedAt: string | null;
    clearedAt: string | null;
    updatedAt: string;
  }>;
  activeTargetRole: {
    id: string;
    name: string;
    source: "PREDEFINED" | "JD" | "RESUME";
    createdAt: string;
    skills: Array<{
      skillName: string;
      targetLevel: SkillLevel;
    }>;
  } | null;
}

export async function fetchAdminUsers(
  token: string,
  params: { search?: string; page?: number; limit?: number } = {}
): Promise<AdminUserListResponseDto> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<AdminUserListResponseDto>(`/api/admin/users${suffix}`, {
    token,
  });
}

export async function fetchAdminUserProfile(
  token: string,
  userId: string
): Promise<AdminUserProfileDto> {
  const data = await apiFetch<{ profile: AdminUserProfileDto }>(
    `/api/admin/users/${userId}`,
    { token }
  );
  return data.profile;
}
