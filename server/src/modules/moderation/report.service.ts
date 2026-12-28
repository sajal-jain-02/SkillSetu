import type { QuestionStatus } from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import {
  ModerationConflictError,
  ModerationForbiddenError,
  ModerationNotFoundError,
  ModerationValidationError,
  type ModerationStore,
  type ModerationTx,
  type QuestionReportDto,
  type SubmitReportInput,
  type SubmitReportResult,
} from "./moderation.types";

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

export async function submitQuestionReport(
  store: ModerationStore,
  userId: string,
  questionId: string,
  input: SubmitReportInput
): Promise<SubmitReportResult> {
  const assessment = await store.assessment.findFirst({
    where: { id: input.assessmentId },
    select: {
      id: true,
      userId: true,
      status: true,
    },
  });

  if (!assessment) {
    throw new ModerationNotFoundError("Assessment not found.");
  }

  if (assessment.userId !== userId) {
    throw new ModerationForbiddenError(
      "You can only report questions from your own assessments."
    );
  }

  if (assessment.status !== "IN_PROGRESS" && assessment.status !== "COMPLETED") {
    throw new ModerationValidationError(
      "Questions can only be reported from IN_PROGRESS or COMPLETED assessments."
    );
  }

  const answer = await store.assessmentAnswer.findFirst({
    where: {
      assessmentId: input.assessmentId,
      questionId,
    },
    select: { id: true },
  });

  if (!answer) {
    throw new ModerationNotFoundError(
      "Question does not belong to the specified assessment."
    );
  }

  return store.$transaction(async (tx: ModerationTx) => {
    const question = await tx.question.findUnique({
      where: { id: questionId },
      select: { id: true, status: true },
    });

    if (!question) {
      throw new ModerationNotFoundError("Question not found.");
    }

    let createdReport: QuestionReportDto;
    try {
      createdReport = await tx.questionReport.create({
        data: {
          questionId,
          assessmentId: input.assessmentId,
          userId,
          reason: input.reason,
          comment: input.comment.trim(),
          status: "OPEN",
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ModerationConflictError(
          "You have already reported this question."
        );
      }
      throw err;
    }

    const incremented = await tx.question.update({
      where: { id: questionId },
      data: {
        reportCount: { increment: 1 },
      },
      select: {
        id: true,
        status: true,
        reportCount: true,
      },
    });

    const openReportCount = incremented.reportCount;
    let nextStatus: QuestionStatus = incremented.status;
    if (
      openReportCount >= SYSTEM_CONFIG.AUTO_HIDE_REPORT_THRESHOLD &&
      incremented.status !== "RETIRED" &&
      incremented.status !== "HIDDEN"
    ) {
      await tx.question.update({
        where: { id: questionId },
        data: { status: "HIDDEN" },
      });
      nextStatus = "HIDDEN";
    }

    return {
      report: createdReport,
      questionStatus: nextStatus,
      openReportCount,
    };
  });
}

export async function listUserReports(
  store: ModerationStore,
  userId: string
): Promise<QuestionReportDto[]> {
  return store.questionReport.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      questionId: true,
      assessmentId: true,
      userId: true,
      reason: true,
      comment: true,
      status: true,
      adminNote: true,
      createdAt: true,
      updatedAt: true,
      question: {
        select: {
          id: true,
          text: true,
          status: true,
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
      },
    },
  });
}
