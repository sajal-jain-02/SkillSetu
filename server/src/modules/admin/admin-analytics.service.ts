import type {
  AdminAnalyticsDto,
  AdminAnalyticsStore,
  AiLogProviderSummaryDto,
  AiLogSummaryDto,
  GapHeatmapItemDto,
} from "./admin.types";

export interface AiLogRow {
  provider: string;
  success: boolean;
  latencyMs: number;
}

export function aggregateAiLogs(logs: AiLogRow[]): AiLogSummaryDto {
  const totalCalls = logs.length;
  let successCalls = 0;
  let failedCalls = 0;
  let totalLatency = 0;

  const byProviderMap = new Map<string, AiLogProviderSummaryDto>();

  for (const log of logs) {
    totalLatency += log.latencyMs;
    if (log.success) {
      successCalls += 1;
    } else {
      failedCalls += 1;
    }

    const existing = byProviderMap.get(log.provider) ?? {
      provider: log.provider,
      total: 0,
      success: 0,
      failed: 0,
    };
    existing.total += 1;
    if (log.success) {
      existing.success += 1;
    } else {
      existing.failed += 1;
    }
    byProviderMap.set(log.provider, existing);
  }

  return {
    totalCalls,
    successCalls,
    failedCalls,
    avgLatencyMs: totalCalls > 0 ? Math.round(totalLatency / totalCalls) : 0,
    byProvider: Array.from(byProviderMap.values()).sort(
      (a, b) => b.total - a.total
    ),
  };
}

export async function getAdminAnalytics(
  store: AdminAnalyticsStore
): Promise<AdminAnalyticsDto> {
  const [
    totalUsers,
    totalAssessments,
    questionGroups,
    openReports,
    aiLogs,
    gaps,
  ] = await Promise.all([
    store.user.count(),
    store.assessment.count(),
    store.question.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    store.questionReport.count({ where: { status: "OPEN" } }),
    store.aiLog.findMany({
      select: { provider: true, success: true, latencyMs: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    store.competencyGap.findMany({
      select: {
        status: true,
        topicId: true,
        topic: {
          select: {
            id: true,
            name: true,
            level: true,
            skill: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const group of questionGroups) {
    statusCounts[group.status] = group._count._all;
  }

  const gapMap = new Map<string, GapHeatmapItemDto>();
  for (const gap of gaps) {
    if (!gap.topic || !gap.topic.skill) continue;
    const key = `${gap.topic.skill.id}::${gap.topicId}::${gap.topic.level}`;
    const existing = gapMap.get(key) ?? {
      topicId: gap.topicId,
      topicName: gap.topic.name,
      skillId: gap.topic.skill.id,
      skillName: gap.topic.skill.name,
      level: gap.topic.level,
      activeGaps: 0,
      totalGaps: 0,
    };
    existing.totalGaps += 1;
    if (gap.status === "SUSPECTED" || gap.status === "LEARNING") {
      existing.activeGaps += 1;
    }
    gapMap.set(key, existing);
  }

  const gapHeatmap = Array.from(gapMap.values())
    .sort((a, b) => {
      if (b.activeGaps !== a.activeGaps) return b.activeGaps - a.activeGaps;
      if (b.totalGaps !== a.totalGaps) return b.totalGaps - a.totalGaps;
      return a.topicName.localeCompare(b.topicName);
    })
    .slice(0, 10);

  return {
    totalUsers,
    totalAssessments,
    activeQuestions: (statusCounts.ACTIVE ?? 0) + (statusCounts.VERIFIED ?? 0),
    hiddenQuestions: statusCounts.HIDDEN ?? 0,
    needsReviewQuestions: statusCounts.NEEDS_REVIEW ?? 0,
    draftQuestions: statusCounts.DRAFT ?? 0,
    retiredQuestions: statusCounts.RETIRED ?? 0,
    openReports,
    aiStats: aggregateAiLogs(aiLogs),
    gapHeatmap,
  };
}
