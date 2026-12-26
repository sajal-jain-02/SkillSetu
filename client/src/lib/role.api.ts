import { apiFetch } from "@/lib/api";
import type { SkillLevel } from "@/lib/assessment.api";

export type TargetRoleSource = "PREDEFINED" | "JD";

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
  createdAt: string;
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

export interface MatchedSkillItemDto {
  skillId: string;
  skillName: string;
  category: string;
  suggestedLevel: SkillLevel;
  label?: "AI suggestion";
}

export interface JdAnalysisResultDto {
  targetRoleId: string | null;
  roleTitle: string;
  whatTheyAsk: string;
  needs: string[];
  prepPlan: string[];
  matchedSkills: MatchedSkillItemDto[];
  unmatchedKeywords: string[];
}

export interface ResumeAnalysisResultDto {
  profileSummary: string;
  needs: string[];
  prepPlan: string[];
  suggestedSkills: MatchedSkillItemDto[];
  unmatchedKeywords: string[];
}

export async function fetchPredefinedRoles(
  token: string
): Promise<PredefinedRoleDto[]> {
  const data = await apiFetch<{ roles: PredefinedRoleDto[] }>(
    "/api/roles/predefined",
    { token }
  );
  return data.roles;
}

export async function fetchTargetRoles(
  token: string
): Promise<TargetRoleDto[]> {
  const data = await apiFetch<{ targets: TargetRoleDto[] }>(
    "/api/roles/targets",
    { token }
  );
  return data.targets;
}

export async function createTargetRole(
  token: string,
  input: CreateTargetRoleInput
): Promise<TargetRoleDto> {
  const data = await apiFetch<{ targetRole: TargetRoleDto }>(
    "/api/roles/target",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
  return data.targetRole;
}

export async function activateTargetRole(
  token: string,
  targetRoleId: string
): Promise<TargetRoleDto> {
  const data = await apiFetch<{ targetRole: TargetRoleDto }>(
    `/api/roles/targets/${targetRoleId}/activate`,
    {
      method: "PATCH",
      token,
    }
  );
  return data.targetRole;
}

export async function fetchRoleReadiness(
  token: string
): Promise<RoleReadinessDto> {
  return apiFetch<RoleReadinessDto>("/api/roles/readiness", { token });
}

export async function analyzeJobDescription(
  token: string,
  jdText: string,
  saveTarget = true
): Promise<JdAnalysisResultDto> {
  const data = await apiFetch<{ analysis: JdAnalysisResultDto }>(
    "/api/roles/jd/analyze",
    {
      method: "POST",
      token,
      body: JSON.stringify({ jdText, saveTarget }),
    }
  );
  return data.analysis;
}

export async function analyzeResumePdf(
  token: string,
  file: File
): Promise<ResumeAnalysisResultDto> {
  const formData = new FormData();
  formData.append("resume", file);
  const data = await apiFetch<{ analysis: ResumeAnalysisResultDto }>(
    "/api/ingestion/resume/analyze",
    {
      method: "POST",
      token,
      body: formData,
    }
  );
  return data.analysis;
}
