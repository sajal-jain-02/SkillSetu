import { SYSTEM_CONFIG } from "../../../config/constants";
import { aggregateAiLogs } from "./admin-analytics.service";
import {
  AdminNotFoundError,
  type AdminModerationStore,
  type AdminModerationTx,
  type EditAndVerifyQuestionInput,
  type ModerationQueueItemDto,
  type ModerationQueueResultDto,
} from "./admin.types";

export async function getModerationQueue(
  store: AdminModerationStore
): Promise<ModerationQueueResultDto> {
  const [questions, aiLogs] = await Promise.all([
    store.question.findMany({
      where: {
        OR: [
          { status: { in: ["DRAFT", "NEEDS_REVIEW", "HIDDEN"] } },
          { reports: { some: { status: "OPEN" } } },
        ],
      },
      orderBy: [{ reportCount: "desc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        topicId: true,
        text: true,
        options: true,
        correctIndex: true,
        explanation: true,
        source: true,
        status: true,
        answerCount: true,
        correctCount: true,
        reportCount: true,
        createdAt: true,
        updatedAt: true,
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
        reports: {
          where: { status: "OPEN" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            userId: true,
            assessmentId: true,
            reason: true,
            comment: true,
            status: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    }),
    store.aiLog.findMany({
      select: { provider: true, success: true, latencyMs: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  const items: ModerationQueueItemDto[] = questions.map((q) => ({
    ...q,
    accuracyPct:
      q.answerCount > 0
        ? Math.round((q.correctCount / q.answerCount) * 1000) / 10
        : null,
  }));

  return {
    items,
    aiStats: aggregateAiLogs(aiLogs),
  };
}

export async function editAndVerifyQuestion(
  store: AdminModerationStore,
  questionId: string,
  input: EditAndVerifyQuestionInput
) {
  const resolvedText = input.text ?? input.questionText;

  return store.$transaction(async (tx: AdminModerationTx) => {
    const existing = await tx.question.findUnique({
      where: { id: questionId },
      select: { id: true },
    });

    if (!existing) {
      throw new AdminNotFoundError("Question not found.");
    }

    const updatedQuestion = await tx.question.update({
      where: { id: questionId },
      data: {
        ...(resolvedText !== undefined ? { text: resolvedText } : {}),
        ...(input.options !== undefined ? { options: input.options } : {}),
        ...(input.correctIndex !== undefined
          ? { correctIndex: input.correctIndex }
          : {}),
        ...(input.explanation !== undefined
          ? { explanation: input.explanation }
          : {}),
        status: input.status ?? "VERIFIED",
        reportCount: 0,
      },
    });

    const resolvedReports = await tx.questionReport.updateMany({
      where: {
        questionId,
        status: "OPEN",
      },
      data: {
        status: "ACCEPTED",
        ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}),
      },
    });

    return {
      question: updatedQuestion,
      resolvedReportsCount: resolvedReports.count,
    };
  });
}

export async function retireQuestion(
  store: AdminModerationStore,
  questionId: string,
  adminNote?: string
) {
  return store.$transaction(async (tx: AdminModerationTx) => {
    const existing = await tx.question.findUnique({
      where: { id: questionId },
      select: { id: true },
    });

    if (!existing) {
      throw new AdminNotFoundError("Question not found.");
    }

    const updatedQuestion = await tx.question.update({
      where: { id: questionId },
      data: {
        status: "RETIRED",
        reportCount: 0,
      },
    });

    const resolvedReports = await tx.questionReport.updateMany({
      where: {
        questionId,
        status: "OPEN",
      },
      data: {
        status: "ACCEPTED",
        ...(adminNote !== undefined ? { adminNote } : {}),
      },
    });

    return {
      question: updatedQuestion,
      resolvedReportsCount: resolvedReports.count,
    };
  });
}

export async function rejectQuestionReport(
  store: AdminModerationStore,
  reportId: string,
  adminNote: string
) {
  return store.$transaction(async (tx: AdminModerationTx) => {
    const existingReport = await tx.questionReport.findUnique({
      where: { id: reportId },
      select: { id: true, questionId: true, status: true },
    });

    if (!existingReport) {
      throw new AdminNotFoundError("Question report not found.");
    }

    const updatedReport = await tx.questionReport.update({
      where: { id: reportId },
      data: {
        status: "REJECTED",
        adminNote,
      },
    });

    const remainingOpenCount = await tx.questionReport.count({
      where: {
        questionId: existingReport.questionId,
        status: "OPEN",
      },
    });

    const question = await tx.question.findUnique({
      where: { id: existingReport.questionId },
      select: { id: true, status: true },
    });

    const shouldRestore =
      Boolean(question) &&
      question.status === "HIDDEN" &&
      remainingOpenCount < SYSTEM_CONFIG.AUTO_HIDE_REPORT_THRESHOLD;

    const updatedQuestion = await tx.question.update({
      where: { id: existingReport.questionId },
      data: {
        reportCount: remainingOpenCount,
        ...(shouldRestore ? { status: "ACTIVE" } : {}),
      },
    });

    return {
      report: updatedReport,
      question: updatedQuestion,
      remainingOpenCount,
      restored: shouldRestore,
    };
  });
}
