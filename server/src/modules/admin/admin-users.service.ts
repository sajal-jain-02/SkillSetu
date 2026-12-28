import type {
  AssessmentMode,
  AssessmentStatus,
  AssessmentType,
  GapStatus,
  PrismaClient,
  Role,
  SkillLevel,
  TargetRoleSource,
} from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import { AdminNotFoundError } from "./admin.types";

export interface AdminUserListQuery {
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminUserListItemDto {
  id: string;
  name: string;
  email: string;
  role: Role;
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
  type: AssessmentType;
  mode: AssessmentMode;
  status: AssessmentStatus;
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
    role: Role;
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
    status: GapStatus;
    attempts: number;
    retestCount: number;
    studiedAt: string | null;
    clearedAt: string | null;
    updatedAt: string;
  }>;
  activeTargetRole: {
    id: string;
    name: string;
    source: TargetRoleSource;
    createdAt: string;
    skills: Array<{
      skillName: string;
      targetLevel: SkillLevel;
    }>;
  } | null;
}

function evaluateAssessmentOutcome(assessment: {
  type: AssessmentType;
  status: AssessmentStatus;
  skills: Array<{ passed: boolean }>;
  answers: Array<{ isCorrect: boolean | null }>;
  retests: Array<{ passed: boolean; scorePct: number }>;
}): {
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  passed: boolean | null;
} {
  const totalQuestions = assessment.answers.length;
  const correctCount = assessment.answers.filter(
    (a) => a.isCorrect === true
  ).length;
  const rawScore =
    totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
  const scorePct = Math.round(rawScore * 10) / 10;

  if (assessment.status !== "COMPLETED") {
    return { totalQuestions, correctCount, scorePct, passed: null };
  }

  if (assessment.type === "MINI_RETEST") {
    const record = assessment.retests[0];
    const passed = record
      ? record.passed
      : scorePct >= SYSTEM_CONFIG.MINI_RETEST_PASS_PERCENTAGE;
    return {
      totalQuestions,
      correctCount,
      scorePct: record ? Math.round(record.scorePct * 10) / 10 : scorePct,
      passed,
    };
  }

  const passed =
    assessment.skills.length > 0
      ? assessment.skills.every((s) => s.passed)
      : scorePct >= SYSTEM_CONFIG.PASS_LEVEL_PERCENTAGE;

  return { totalQuestions, correctCount, scorePct, passed };
}

export async function listAdminUsers(
  prisma: PrismaClient,
  query: AdminUserListQuery
): Promise<AdminUserListResponseDto> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 25));
  const search = query.search?.trim();

  const where = search
    ? {
        OR: [
          { id: { contains: search, mode: "insensitive" as const } },
          { name: { contains: search, mode: "insensitive" as const } },
          { email: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : undefined;

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        assessments: {
          select: {
            type: true,
            status: true,
            skills: { select: { passed: true } },
            answers: { select: { isCorrect: true } },
            retests: { select: { passed: true, scorePct: true } },
          },
        },
        gaps: {
          select: { status: true },
        },
      },
    }),
  ]);

  const users: AdminUserListItemDto[] = rows.map((user) => {
    let passedExams = 0;
    let failedExams = 0;
    let inProgressExams = 0;

    for (const assessment of user.assessments) {
      if (assessment.status === "IN_PROGRESS") {
        inProgressExams += 1;
      } else if (assessment.status === "COMPLETED") {
        const outcome = evaluateAssessmentOutcome(assessment);
        if (outcome.passed) passedExams += 1;
        else failedExams += 1;
      }
    }

    let pendingGaps = 0;
    let clearedGaps = 0;
    for (const gap of user.gaps) {
      if (gap.status === "CLEARED") clearedGaps += 1;
      else pendingGaps += 1;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      totalExams: user.assessments.length,
      passedExams,
      failedExams,
      inProgressExams,
      pendingGaps,
      clearedGaps,
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { users, total, page, limit, totalPages };
}

export async function getAdminUserProfile(
  prisma: PrismaClient,
  userId: string
): Promise<AdminUserProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      assessments: {
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          type: true,
          mode: true,
          status: true,
          startedAt: true,
          submittedAt: true,
          skills: {
            select: {
              level: true,
              scorePct: true,
              passed: true,
              skill: { select: { name: true } },
            },
          },
          answers: {
            select: { isCorrect: true },
          },
          retests: {
            select: {
              scorePct: true,
              passed: true,
              gap: {
                select: {
                  topic: {
                    select: {
                      name: true,
                      level: true,
                      skill: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      progress: {
        orderBy: { lastAssessedAt: "desc" },
        select: {
          skillId: true,
          highestLevelCleared: true,
          lastAssessedAt: true,
          skill: { select: { name: true, category: true } },
        },
      },
      gaps: {
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          attempts: true,
          studiedAt: true,
          clearedAt: true,
          updatedAt: true,
          topic: {
            select: {
              name: true,
              level: true,
              skill: { select: { name: true } },
            },
          },
          _count: { select: { retests: true } },
        },
      },
      targetRoles: {
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          name: true,
          source: true,
          createdAt: true,
          skills: {
            select: {
              targetLevel: true,
              skill: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AdminNotFoundError("User not found.");
  }

  let completedExams = 0;
  let passedExams = 0;
  let failedExams = 0;
  let inProgressExams = 0;
  let abandonedExams = 0;
  let scoreSum = 0;

  const assessments: AdminUserAssessmentDto[] = user.assessments.map((a) => {
    const outcome = evaluateAssessmentOutcome(a);
    if (a.status === "COMPLETED") {
      completedExams += 1;
      scoreSum += outcome.scorePct;
      if (outcome.passed) passedExams += 1;
      else failedExams += 1;
    } else if (a.status === "IN_PROGRESS") {
      inProgressExams += 1;
    } else if (a.status === "ABANDONED") {
      abandonedExams += 1;
    }

    const retestTopic = a.retests[0]?.gap?.topic
      ? {
          topicName: a.retests[0].gap.topic.name,
          skillName: a.retests[0].gap.topic.skill.name,
          level: a.retests[0].gap.topic.level,
        }
      : null;

    return {
      id: a.id,
      type: a.type,
      mode: a.mode,
      status: a.status,
      startedAt: a.startedAt.toISOString(),
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      totalQuestions: outcome.totalQuestions,
      correctCount: outcome.correctCount,
      scorePct: outcome.scorePct,
      passed: outcome.passed,
      skills: a.skills.map((s) => ({
        skillName: s.skill.name,
        level: s.level,
        scorePct: Math.round(s.scorePct * 10) / 10,
        passed: s.passed,
      })),
      retestTopic,
    };
  });

  let pendingGaps = 0;
  let clearedGaps = 0;
  const gaps = user.gaps.map((g) => {
    if (g.status === "CLEARED") clearedGaps += 1;
    else pendingGaps += 1;

    return {
      id: g.id,
      topicName: g.topic.name,
      skillName: g.topic.skill.name,
      level: g.topic.level,
      status: g.status,
      attempts: g.attempts,
      retestCount: g._count.retests,
      studiedAt: g.studiedAt ? g.studiedAt.toISOString() : null,
      clearedAt: g.clearedAt ? g.clearedAt.toISOString() : null,
      updatedAt: g.updatedAt.toISOString(),
    };
  });

  const activeRole = user.targetRoles[0] ?? null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    },
    summary: {
      totalExams: user.assessments.length,
      completedExams,
      passedExams,
      failedExams,
      inProgressExams,
      abandonedExams,
      averageScorePct:
        completedExams > 0
          ? Math.round((scoreSum / completedExams) * 10) / 10
          : null,
      pendingGaps,
      clearedGaps,
    },
    assessments,
    skillProgress: user.progress.map((p) => ({
      skillId: p.skillId,
      skillName: p.skill.name,
      category: p.skill.category,
      highestLevelCleared: p.highestLevelCleared,
      lastAssessedAt: p.lastAssessedAt.toISOString(),
    })),
    gaps,
    activeTargetRole: activeRole
      ? {
          id: activeRole.id,
          name: activeRole.name,
          source: activeRole.source,
          createdAt: activeRole.createdAt.toISOString(),
          skills: activeRole.skills.map((s) => ({
            skillName: s.skill.name,
            targetLevel: s.targetLevel,
          })),
        }
      : null,
  };
}
