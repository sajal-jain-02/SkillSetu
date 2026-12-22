import { compareSkillLevels, SYSTEM_CONFIG } from "../../../config/constants";
import {
  ScoringConflictError,
  ScoringNotFoundError,
  type AssessmentResultDto,
  type FlaggedGapDto,
  type GapRecord,
  type LoadedScoredAssessment,
  type QuestionReviewDto,
  type ScoringStore,
  type SkillScoreResultDto,
} from "./scoring.types";

const FULL_ASSESSMENT_INCLUDE = {
  skills: {
    include: {
      skill: { select: { name: true } },
    },
  },
  answers: {
    orderBy: { questionOrder: "asc" as const },
    include: {
      question: {
        select: {
          topicId: true,
          topic: {
            select: {
              name: true,
              skillId: true,
            },
          },
        },
      },
    },
  },
};

function roundScore(correct: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((correct / total) * 10000) / 100;
}

function buildResultDto(
  assessment: LoadedScoredAssessment,
  skillResults: SkillScoreResultDto[],
  questions: QuestionReviewDto[],
  flaggedGaps: FlaggedGapDto[],
  submittedAt: Date
): AssessmentResultDto {
  const totalQuestions = questions.length;
  const correctCount = questions.filter((q) => q.isCorrect).length;
  const scorePct = roundScore(correctCount, totalQuestions);
  const passed =
    totalQuestions > 0 &&
    correctCount / totalQuestions >= SYSTEM_CONFIG.PASS_LEVEL_PERCENTAGE / 100;
  const durationSeconds = Math.max(
    0,
    Math.round((submittedAt.getTime() - assessment.startedAt.getTime()) / 1000)
  );

  return {
    id: assessment.id,
    mode: assessment.mode,
    type: assessment.type,
    status: "COMPLETED",
    startedAt: assessment.startedAt,
    submittedAt,
    durationSeconds,
    totalQuestions,
    correctCount,
    scorePct,
    passed,
    skills: skillResults,
    questions,
    flaggedGaps,
  };
}

/**
 * Atomically claims an IN_PROGRESS assessment via conditional `updateMany` (§B4),
 * grades from AssessmentAnswer snapshots (§A4), updates SkillProgress & CompetencyGap
 * strictly on FULL assessments (§B1, §B2), and returns the complete snapshot review.
 */
export async function submitAssessment(
  store: ScoringStore,
  userId: string,
  assessmentId: string,
  now: Date = new Date()
): Promise<AssessmentResultDto> {
  return store.$transaction(
    async (tx) => {
    const claim = await tx.assessment.updateMany({
      where: {
        id: assessmentId,
        userId,
        status: "IN_PROGRESS",
        submittedAt: null,
      },
      data: {
        status: "COMPLETED",
        submittedAt: now,
      },
    });

    if (claim.count !== 1) {
      const existing = await tx.assessment.findFirst({
        where: { id: assessmentId, userId },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw new ScoringNotFoundError();
      }
      throw new ScoringConflictError(
        "Assessment has already been submitted or abandoned."
      );
    }

    const assessment: LoadedScoredAssessment | null = await tx.assessment.findFirst({
      where: { id: assessmentId, userId },
      include: FULL_ASSESSMENT_INCLUDE,
    });

    if (!assessment) {
      throw new ScoringNotFoundError();
    }

    const sortedAnswers = [...assessment.answers].sort(
      (a, b) => a.questionOrder - b.questionOrder
    );

    const questionReviews: QuestionReviewDto[] = [];
    const failedTopicIds = new Set<string>();
    const dbUpdates: Array<Promise<unknown>> = [];
    const questionUpdatePromises: Array<Promise<any>> = [];

    for (const ans of sortedAnswers) {
      // Unanswered questions (chosenIndex === null) are graded false (§B3)
      const isCorrect =
        ans.chosenIndex !== null &&
        ans.optionOrder[ans.chosenIndex] === ans.correctIndexSnapshot;

      dbUpdates.push(
        tx.assessmentAnswer.update({
          where: { id: ans.id },
          data: { isCorrect },
        })
      );

      // Only answered questions increment Question telemetry counters (§B3)
      if (ans.chosenIndex !== null) {
        questionUpdatePromises.push(
          tx.question.update({
            where: { id: ans.questionId },
            data: {
              answerCount: { increment: 1 },
              ...(isCorrect ? { correctCount: { increment: 1 } } : {}),
            },
            select: {
              id: true,
              status: true,
              answerCount: true,
              correctCount: true,
            },
          })
        );
      }

      if (!isCorrect) {
        failedTopicIds.add(ans.question.topicId);
      }

      questionReviews.push({
        answerId: ans.id,
        questionId: ans.questionId,
        questionOrder: ans.questionOrder,
        skillId: ans.question.topic.skillId,
        topicId: ans.question.topicId,
        topicName: ans.question.topic.name,
        questionText: ans.questionTextSnapshot,
        options: ans.optionOrder.map((idx) => ans.optionsSnapshot[idx]),
        chosenIndex: ans.chosenIndex,
        correctIndex: ans.optionOrder.indexOf(ans.correctIndexSnapshot),
        isCorrect,
        explanation: ans.explanationSnapshot,
      });
    }

    const [, updatedQuestions] = await Promise.all([
      Promise.all(dbUpdates),
      Promise.all(questionUpdatePromises),
    ]);

    const telemetryFlagPromises: Array<Promise<unknown>> = [];
    for (const updatedQ of updatedQuestions) {
      if (
        updatedQ &&
        (updatedQ.status === "ACTIVE" || updatedQ.status === "VERIFIED") &&
        typeof updatedQ.answerCount === "number" &&
        typeof updatedQ.correctCount === "number" &&
        updatedQ.answerCount >= SYSTEM_CONFIG.TELEMETRY_MIN_ANSWERS
      ) {
        const accuracy = updatedQ.correctCount / updatedQ.answerCount;
        if (
          accuracy < SYSTEM_CONFIG.UNHEALTHY_LOW_ACCURACY_THRESHOLD ||
          accuracy > SYSTEM_CONFIG.UNHEALTHY_HIGH_ACCURACY_THRESHOLD
        ) {
          telemetryFlagPromises.push(
            tx.question.update({
              where: { id: updatedQ.id },
              data: { status: "NEEDS_REVIEW" },
            })
          );
        }
      }
    }
    if (telemetryFlagPromises.length > 0) {
      await Promise.all(telemetryFlagPromises);
    }

    const skillResults: SkillScoreResultDto[] = await Promise.all(
      assessment.skills.map(async (skillRow) => {
        const skillAnswers = questionReviews.filter(
          (q) => q.skillId === skillRow.skillId
        );
        const total = skillAnswers.length;
        const correct = skillAnswers.filter((q) => q.isCorrect).length;
        const scorePct = roundScore(correct, total);
        const passed =
          total > 0 &&
          correct / total >= SYSTEM_CONFIG.PASS_LEVEL_PERCENTAGE / 100;

        await tx.assessmentSkill.update({
          where: { id: skillRow.id },
          data: { scorePct, passed },
        });

        return {
          skillId: skillRow.skillId,
          skillName: skillRow.skill.name,
          level: skillRow.level,
          totalQuestions: total,
          correctCount: correct,
          scorePct,
          passed,
        };
      })
    );

    const flaggedGaps: FlaggedGapDto[] = [];

    // SkillProgress & CompetencyGap mutations apply strictly to FULL assessments (§B1)
    if (assessment.type === "FULL") {
      await Promise.all(
        skillResults.map(async (skillResult) => {
          const existingProgress = await tx.skillProgress.findUnique({
            where: {
              userId_skillId: { userId, skillId: skillResult.skillId },
            },
            select: { highestLevelCleared: true },
          });

          let nextLevel = existingProgress?.highestLevelCleared ?? null;
          if (
            skillResult.passed &&
            (nextLevel === null ||
              compareSkillLevels(skillResult.level, nextLevel) > 0)
          ) {
            nextLevel = skillResult.level;
          }

          return tx.skillProgress.upsert({
            where: {
              userId_skillId: { userId, skillId: skillResult.skillId },
            },
            create: {
              userId,
              skillId: skillResult.skillId,
              highestLevelCleared: nextLevel,
              lastAssessedAt: now,
            },
            update: {
              highestLevelCleared: nextLevel,
              lastAssessedAt: now,
            },
          });
        })
      );

      if (failedTopicIds.size > 0) {
        const topicIdList = Array.from(failedTopicIds);
        const existingGaps: GapRecord[] = await tx.competencyGap.findMany({
          where: { userId, topicId: { in: topicIdList } },
          include: { topic: { select: { name: true, skillId: true } } },
        });
        const gapByTopicId = new Map(existingGaps.map((g) => [g.topicId, g]));

        const gapResults = await Promise.all(
          topicIdList.map(async (topicId): Promise<FlaggedGapDto> => {
            const existingGap = gapByTopicId.get(topicId);
            if (!existingGap) {
              const created = await tx.competencyGap.create({
                data: { userId, topicId, status: "SUSPECTED", attempts: 0 },
                include: { topic: { select: { name: true, skillId: true } } },
              });
              return {
                id: created.id,
                topicId: created.topicId,
                topicName: created.topic?.name ?? "",
                skillId: created.topic?.skillId ?? "",
                status: created.status,
              };
            }
            if (existingGap.status === "CLEARED") {
              const reopened = await tx.competencyGap.update({
                where: { id: existingGap.id },
                data: { status: "SUSPECTED", clearedAt: null },
                include: { topic: { select: { name: true, skillId: true } } },
              });
              return {
                id: reopened.id,
                topicId: reopened.topicId,
                topicName: reopened.topic?.name ?? "",
                skillId: reopened.topic?.skillId ?? "",
                status: reopened.status,
              };
            }
            // SUSPECTED or LEARNING gaps stay unchanged (§B2)
            return {
              id: existingGap.id,
              topicId: existingGap.topicId,
              topicName: existingGap.topic?.name ?? "",
              skillId: existingGap.topic?.skillId ?? "",
              status: existingGap.status,
            };
          })
        );
        flaggedGaps.push(...gapResults);
      }
    } else if (assessment.type === "MINI_RETEST") {
      const topicIds = Array.from(
        new Set(sortedAnswers.map((ans) => ans.question.topicId))
      );
      if (topicIds.length !== 1) {
        throw new ScoringConflictError(
          "Mini-retest assessment must target exactly one topic."
        );
      }

      const targetTopicId = topicIds[0];
      const targetGap: { id: string; status: string } | null =
        await tx.competencyGap.findUnique({
          where: {
            userId_topicId: {
              userId,
              topicId: targetTopicId,
            },
          },
          select: { id: true, status: true },
        });

      if (!targetGap) {
        throw new ScoringNotFoundError("Target competency gap not found.");
      }

      const total = questionReviews.length;
      const correct = questionReviews.filter((q) => q.isCorrect).length;
      const retestScorePct =
        total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;
      const retestPassed =
        total > 0 &&
        correct / total >= SYSTEM_CONFIG.MINI_RETEST_PASS_PERCENTAGE / 100;

      await tx.retestRecord.create({
        data: {
          gapId: targetGap.id,
          assessmentId: assessment.id,
          scorePct: retestScorePct,
          passed: retestPassed,
          takenAt: now,
        },
      });

      if (retestPassed) {
        await tx.competencyGap.update({
          where: { id: targetGap.id },
          data: {
            status: "CLEARED",
            clearedAt: now,
          },
        });
      } else {
        await tx.competencyGap.update({
          where: { id: targetGap.id },
          data: {
            status: "SUSPECTED",
            studiedAt: null,
            attempts: { increment: 1 },
          },
        });
      }
    }

    return buildResultDto(
      assessment,
      skillResults,
      questionReviews,
      flaggedGaps,
      now
    );
    },
    { maxWait: 10000, timeout: 20000 }
  );
}

/**
 * Loads a completed assessment's snapshot-backed result for page refresh safety (§A4).
 */
export async function getAssessmentResult(
  store: ScoringStore,
  userId: string,
  assessmentId: string
): Promise<AssessmentResultDto> {
  const assessment: LoadedScoredAssessment | null =
    await store.assessment.findFirst({
      where: { id: assessmentId, userId },
      include: FULL_ASSESSMENT_INCLUDE,
    });

  if (!assessment) {
    throw new ScoringNotFoundError();
  }
  if (assessment.status !== "COMPLETED" || !assessment.submittedAt) {
    throw new ScoringConflictError(
      "Assessment results are only available after submission."
    );
  }

  const sortedAnswers = [...assessment.answers].sort(
    (a, b) => a.questionOrder - b.questionOrder
  );

  const failedTopicIds = new Set<string>();
  const questionReviews: QuestionReviewDto[] = sortedAnswers.map((ans) => {
    const isCorrect = Boolean(ans.isCorrect);
    if (!isCorrect) {
      failedTopicIds.add(ans.question.topicId);
    }
    return {
      answerId: ans.id,
      questionId: ans.questionId,
      questionOrder: ans.questionOrder,
      skillId: ans.question.topic.skillId,
      topicId: ans.question.topicId,
      topicName: ans.question.topic.name,
      questionText: ans.questionTextSnapshot,
      options: ans.optionOrder.map((idx) => ans.optionsSnapshot[idx]),
      chosenIndex: ans.chosenIndex,
      correctIndex: ans.optionOrder.indexOf(ans.correctIndexSnapshot),
      isCorrect,
      explanation: ans.explanationSnapshot,
    };
  });

  const skillResults: SkillScoreResultDto[] = assessment.skills.map((s) => {
    const skillAnswers = questionReviews.filter((q) => q.skillId === s.skillId);
    return {
      skillId: s.skillId,
      skillName: s.skill.name,
      level: s.level,
      totalQuestions: skillAnswers.length,
      correctCount: skillAnswers.filter((q) => q.isCorrect).length,
      scorePct: s.scorePct,
      passed: s.passed,
    };
  });

  let flaggedGaps: FlaggedGapDto[] = [];
  if (assessment.type === "FULL" && failedTopicIds.size > 0) {
    const gaps: GapRecord[] = await store.competencyGap.findMany({
      where: { userId, topicId: { in: Array.from(failedTopicIds) } },
      include: { topic: { select: { name: true, skillId: true } } },
    });
    flaggedGaps = gaps.map((g) => ({
      id: g.id,
      topicId: g.topicId,
      topicName: g.topic?.name ?? "",
      skillId: g.topic?.skillId ?? "",
      status: g.status,
    }));
  }

  return buildResultDto(
    assessment,
    skillResults,
    questionReviews,
    flaggedGaps,
    assessment.submittedAt
  );
}
