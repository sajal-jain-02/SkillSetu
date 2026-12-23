import type { GapStatus } from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import { generateOptionOrder, shuffleArray } from "../quiz/quiz-shuffle.util";
import {
  ActiveAssessmentConflictError,
  InsufficientQuestionsError,
  type ActiveAssessmentDto,
  type QuizQuestionRecord,
} from "../quiz/quiz.types";
import {
  GapNotFoundError,
  GapStateConflictError,
  GapStudyGateError,
  type GapListItemDto,
  type GapStore,
  type PersistedGapRow,
} from "./gap.types";

const GAP_LIST_INCLUDE = {
  topic: {
    select: {
      id: true,
      name: true,
      level: true,
      skillId: true,
      skill: { select: { name: true } },
    },
  },
  retests: {
    orderBy: { takenAt: "desc" as const },
    select: {
      id: true,
      assessmentId: true,
      scorePct: true,
      passed: true,
      takenAt: true,
    },
  },
};

function mapGapToDto(row: PersistedGapRow): GapListItemDto {
  return {
    id: row.id,
    topicId: row.topicId,
    topicName: row.topic.name,
    level: row.topic.level,
    skillId: row.topic.skillId,
    skillName: row.topic.skill.name,
    status: row.status,
    attempts: row.attempts,
    studiedAt: row.studiedAt,
    clearedAt: row.clearedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    retestCount: row.retests.length,
    retests: row.retests,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

/**
 * Lists competency gaps for the authenticated user, optionally filtered by status.
 */
export async function listUserGaps(
  store: GapStore,
  userId: string,
  status?: GapStatus
): Promise<GapListItemDto[]> {
  const rows: PersistedGapRow[] = await store.competencyGap.findMany({
    where: {
      userId,
      ...(status ? { status } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: GAP_LIST_INCLUDE,
  });

  return rows.map(mapGapToDto);
}

/**
 * Toggles remediation study confirmation for a gap (`SUSPECTED <-> LEARNING`).
 * Rejects `CLEARED` gaps with `409 Conflict`.
 */
export async function markGapStudied(
  store: GapStore,
  userId: string,
  gapId: string,
  studied = true,
  now: Date = new Date()
): Promise<GapListItemDto> {
  const existing: PersistedGapRow | null =
    await store.competencyGap.findFirst({
      where: { id: gapId, userId },
      include: GAP_LIST_INCLUDE,
    });

  if (!existing) {
    throw new GapNotFoundError();
  }

  if (existing.status === "CLEARED") {
    throw new GapStateConflictError();
  }

  if (studied && existing.status === "LEARNING") {
    return mapGapToDto(existing);
  }

  if (!studied && existing.status === "SUSPECTED") {
    return mapGapToDto(existing);
  }

  const updated: PersistedGapRow = await store.competencyGap.update({
    where: { id: existing.id },
    data: {
      status: studied ? "LEARNING" : "SUSPECTED",
      studiedAt: studied ? now : null,
    },
    include: GAP_LIST_INCLUDE,
  });

  return mapGapToDto(updated);
}

/**
 * Starts a gated 5-question `MINI_RETEST` for a gap in `LEARNING` status (§B6).
 * Enforces `403` study gate, single `IN_PROGRESS` assessment (§A5), unseen-first
 * selection from `ACTIVE`/`VERIFIED` questions (§B3, §C1), and snapshot persistence (§A4).
 */
export async function startMiniRetest(
  store: GapStore,
  userId: string,
  gapId: string,
  rng: () => number = Math.random
): Promise<ActiveAssessmentDto> {
  const gap: PersistedGapRow | null = await store.competencyGap.findFirst({
    where: { id: gapId, userId },
    include: GAP_LIST_INCLUDE,
  });

  if (!gap) {
    throw new GapNotFoundError();
  }

  if (gap.status !== "LEARNING") {
    throw new GapStudyGateError();
  }

  const existingActive: { id: string } | null =
    await store.assessment.findFirst({
      where: { userId, status: "IN_PROGRESS" },
      select: { id: true },
    });

  if (existingActive) {
    throw new ActiveAssessmentConflictError(existingActive.id);
  }

  const requiredCount = SYSTEM_CONFIG.MINI_RETEST_QUESTION_COUNT;
  const candidates: QuizQuestionRecord[] = await store.question.findMany({
    where: {
      topicId: gap.topicId,
      status: { in: ["ACTIVE", "VERIFIED"] },
    },
    select: {
      id: true,
      topicId: true,
      text: true,
      options: true,
      correctIndex: true,
      explanation: true,
      status: true,
    },
  });

  if (candidates.length < requiredCount) {
    throw new InsufficientQuestionsError(
      `Need at least ${requiredCount} active/verified questions for topic "${gap.topic.name}" to start a mini-retest.`
    );
  }

  const seenRows: Array<{ questionId: string }> =
    await store.assessmentAnswer.findMany({
      where: {
        questionId: { in: candidates.map((c) => c.id) },
        chosenIndex: { not: null },
        assessment: { userId, status: "COMPLETED" },
      },
      select: { questionId: true },
    });
  const seenIds = new Set(seenRows.map((r) => r.questionId));

  const unseen = shuffleArray(
    candidates.filter((c) => !seenIds.has(c.id)),
    rng
  );
  const seen = shuffleArray(
    candidates.filter((c) => seenIds.has(c.id)),
    rng
  );
  const selected = [...unseen, ...seen].slice(0, requiredCount);

  const answerCreates = selected.map((question, index) => ({
    questionId: question.id,
    questionOrder: index,
    optionOrder: generateOptionOrder(rng),
    chosenIndex: null,
    questionTextSnapshot: question.text,
    optionsSnapshot: [...question.options],
    correctIndexSnapshot: question.correctIndex,
    explanationSnapshot: question.explanation,
  }));

  let created: {
    id: string;
    mode: "SINGLE" | "ALL_IN_ONE";
    type: "FULL" | "MINI_RETEST";
    status: "IN_PROGRESS";
    startedAt: Date;
    skills: Array<{
      skillId: string;
      level: typeof gap.topic.level;
      skill: { name: string };
    }>;
    answers: Array<{
      questionId: string;
      questionOrder: number;
      optionOrder: number[];
      chosenIndex: number | null;
      questionTextSnapshot: string;
      optionsSnapshot: string[];
      question: {
        topicId: string;
        topic: { name: string; skillId: string; level: typeof gap.topic.level };
      };
    }>;
  };

  try {
    created = await store.assessment.create({
      data: {
        userId,
        mode: "SINGLE",
        type: "MINI_RETEST",
        status: "IN_PROGRESS",
        skills: {
          create: [
            {
              skillId: gap.topic.skillId,
              level: gap.topic.level,
            },
          ],
        },
        answers: {
          create: answerCreates,
        },
      },
      include: {
        skills: {
          include: { skill: { select: { name: true } } },
        },
        answers: {
          orderBy: { questionOrder: "asc" as const },
          include: {
            question: {
              select: {
                topicId: true,
                topic: {
                  select: { name: true, skillId: true, level: true },
                },
              },
            },
          },
        },
      },
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      const concurrent = await store.assessment.findFirst({
        where: { userId, status: "IN_PROGRESS" },
        select: { id: true },
      });
      if (concurrent) {
        throw new ActiveAssessmentConflictError(concurrent.id);
      }
    }
    throw err;
  }

  return {
    id: created.id,
    mode: created.mode,
    type: created.type,
    status: created.status,
    startedAt: created.startedAt,
    skills: created.skills.map((s) => ({
      skillId: s.skillId,
      skillName: s.skill.name,
      level: s.level,
    })),
    questions: created.answers.map((ans) => ({
      questionId: ans.questionId,
      questionOrder: ans.questionOrder,
      topicId: ans.question.topicId,
      topicName: ans.question.topic.name,
      skillId: ans.question.topic.skillId,
      level: ans.question.topic.level,
      text: ans.questionTextSnapshot,
      options: ans.optionOrder.map(
        (origIdx) => ans.optionsSnapshot[origIdx] ?? ""
      ),
      chosenIndex: ans.chosenIndex,
    })),
  };
}
