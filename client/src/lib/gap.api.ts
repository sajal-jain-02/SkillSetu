import { apiFetch } from "@/lib/api";
import type { ActiveAssessmentDto, SkillLevel } from "@/lib/assessment.api";

export type GapStatus = "SUSPECTED" | "LEARNING" | "CLEARED";

export interface RetestHistoryItemDto {
  id: string;
  assessmentId: string;
  scorePct: number;
  passed: boolean;
  takenAt: string;
}

export interface GapListItemDto {
  id: string;
  topicId: string;
  topicName: string;
  level: SkillLevel;
  skillId: string;
  skillName: string;
  status: GapStatus;
  attempts: number;
  studiedAt: string | null;
  clearedAt: string | null;
  createdAt: string;
  updatedAt: string;
  retestCount: number;
  retests: RetestHistoryItemDto[];
}

export interface GapResourceDto {
  id: string;
  topicId: string;
  level: SkillLevel;
  type: "NOTES" | "VIDEO";
  title: string;
  content: string;
  metadata: unknown;
  source: "AI" | "YOUTUBE" | "MANUAL";
  pinned: boolean;
  createdAt: string;
}

export async function fetchGaps(
  token: string,
  status?: GapStatus
): Promise<GapListItemDto[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await apiFetch<{ gaps: GapListItemDto[] }>(`/api/gaps${query}`, {
    token,
  });
  return data.gaps;
}

export async function markGapStudied(
  token: string,
  gapId: string,
  studied = true
): Promise<GapListItemDto> {
  const data = await apiFetch<{ gap: GapListItemDto }>(
    `/api/gaps/${gapId}/study`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify({ studied }),
    }
  );
  return data.gap;
}

export async function fetchGapResources(
  token: string,
  gapId: string
): Promise<GapResourceDto[]> {
  const data = await apiFetch<{ resources: GapResourceDto[] }>(
    `/api/gaps/${gapId}/resources`,
    { token }
  );
  return data.resources;
}

export async function startMiniRetest(
  token: string,
  gapId: string
): Promise<ActiveAssessmentDto> {
  const data = await apiFetch<{ assessment: ActiveAssessmentDto }>(
    `/api/gaps/${gapId}/retest`,
    {
      method: "POST",
      token,
    }
  );
  return data.assessment;
}
