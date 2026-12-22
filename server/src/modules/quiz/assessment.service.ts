import { Prisma } from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import { scheduleLowPoolRefills } from "../ai/ai-refill.service";
import type { AiStore } from "../ai/ai.types";
import { composeQuiz } from "./quiz-compose.engine";
import {
  ActiveAssessmentConflictError,
  AssessmentNotFoundError,
  AssessmentStateError,
  InvalidSkillSelectionError,
  type ActiveAssessmentDto,
  type PersistedAssessmentRecord,
  type QuizStore,
  type SkillCatalogItemDto,
  type StartAssessmentInput,
} from "./quiz.types";

function isUniqueConstraintError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2002";
  }
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

/**
 * Maps a persisted assessment to a client-safe DTO.
 * Strictly omits `correctIndex`, `correctIndexSnapshot`, `explanationSnapshot`,
 * and unshuffled `optionsSnapshot` (Zero Client Trust).
 */
function toActiveAssessmentDto(
  record: PersistedAssessmentRecord,
  optionsLookup?: Map<string, string[]>
): ActiveAssessmentDto {
  const sortedAnswers = [...record.answers].sort(
    (a, b) => a.questionOrder - b.questionOrder
  );

  return {
    id: record.id,
    mode: record.mode,
    type: record.type,
    status: record.status,
    startedAt: record.startedAt,
    skills: record.skills.map((s) => ({
      skillId: s.skillId,
      skillName: s.skill.name,
      level: s.level,
    })),
    questions: sortedAnswers.map((ans) => {
      const baseOptions = optionsLookup?.get(ans.questionId) ?? [];
      return {
        questionId: ans.questionId,
        questionOrder: ans.questionOrder,
        skillId: ans.question.topic.skillId,
        topicId: ans.question.topicId,
        topicName: ans.question.topic.name,
        level: ans.question.topic.level,
        text: ans.questionTextSnapshot,
        options:
          baseOptions.length === 4
            ? ans.optionOrder.map((idx) => baseOptions[idx])
            : [],
        chosenIndex: ans.chosenIndex,
      };
    }),
  };
}

const ACTIVE_ASSESSMENT_INCLUDE = {
  skills: {
    include: {
      skill: { select: { name: true } },
    },
  },
  answers: {
    orderBy: { questionOrder: "asc" as const },
    select: {
      questionId: true,
      questionOrder: true,
      optionOrder: true,
      chosenIndex: true,
      questionTextSnapshot: true,
      optionsSnapshot: true,
      question: {
        select: {
          topicId: true,
          topic: {
            select: {
              name: true,
              skillId: true,
              level: true,
            },
          },
        },
      },
    },
  },
};

function buildOptionsLookup(
  answers: Array<{ questionId: string; optionsSnapshot?: string[] }>
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const ans of answers) {
    if (ans.optionsSnapshot) {
      map.set(ans.questionId, ans.optionsSnapshot);
    }
  }
  return map;
}

export async function startAssessment(
  store: QuizStore,
  userId: string,
  input: StartAssessmentInput,
  rng: () => number = Math.random
): Promise<ActiveAssessmentDto> {
  if (input.mode === "SINGLE" && input.skills.length !== 1) {
    throw new InvalidSkillSelectionError(
      "SINGLE mode requires exactly 1 skill."
    );
  }
  if (input.mode === "ALL_IN_ONE") {
    if (
      input.skills.length < 1 ||
      input.skills.length > SYSTEM_CONFIG.ALL_IN_ONE_MAX_SKILLS
    ) {
      throw new InvalidSkillSelectionError(
        `ALL_IN_ONE mode requires between 1 and ${SYSTEM_CONFIG.ALL_IN_ONE_MAX_SKILLS} skills.`
      );
    }
    const uniqueSkillIds = new Set(input.skills.map((s) => s.skillId));
    if (uniqueSkillIds.size !== input.skills.length) {
      throw new InvalidSkillSelectionError("Duplicate skills are not allowed.");
    }
  }

  const existingActive = await store.assessment.findFirst({
    where: { userId, status: "IN_PROGRESS" },
    select: { id: true },
  });
  if (existingActive) {
    throw new ActiveAssessmentConflictError(existingActive.id);
  }

  const composed = await composeQuiz(store, userId, input, rng);

  try {
    const created = await store.assessment.create({
      data: {
        userId,
        mode: input.mode,
        type: "FULL",
        status: "IN_PROGRESS",
        skills: {
          create: input.skills.map((s) => ({
            skillId: s.skillId,
            level: s.level,
          })),
        },
        answers: {
          create: composed.map((item) => ({
            questionId: item.question.id,
            questionOrder: item.questionOrder,
            optionOrder: item.optionOrder,
            questionTextSnapshot: item.question.text,
            optionsSnapshot: item.question.options,
            correctIndexSnapshot: item.question.correctIndex,
            explanationSnapshot: item.question.explanation,
          })),
        },
      },
      include: ACTIVE_ASSESSMENT_INCLUDE,
    });

    const optionsLookup = new Map<string, string[]>(
      composed.map((item) => [item.question.id, item.question.options])
    );

    const uniqueTopics = Array.from(
      new Map(
        composed.map((item) => [
          `${item.topic.id}::${item.topic.level}`,
          {
            topicId: item.topic.id,
            topicName: item.topic.name,
            skillId: item.topic.skillId,
            level: item.topic.level,
          },
        ])
      ).values()
    );
    void scheduleLowPoolRefills(
      store as unknown as Partial<AiStore>,
      userId,
      uniqueTopics
    ).catch(() => undefined);

    return toActiveAssessmentDto(created, optionsLookup);
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      const raced = await store.assessment.findFirst({
        where: { userId, status: "IN_PROGRESS" },
        select: { id: true },
      });
      if (raced) {
        throw new ActiveAssessmentConflictError(raced.id);
      }
    }
    throw err;
  }
}

export async function getActiveAssessment(
  store: QuizStore,
  userId: string
): Promise<ActiveAssessmentDto | null> {
  const active = await store.assessment.findFirst({
    where: { userId, status: "IN_PROGRESS" },
    include: ACTIVE_ASSESSMENT_INCLUDE,
  });

  if (!active) {
    return null;
  }

  const optionsLookup = buildOptionsLookup(active.answers);
  return toActiveAssessmentDto(active, optionsLookup);
}

export async function saveDraftAnswer(
  store: QuizStore,
  userId: string,
  assessmentId: string,
  questionId: string,
  chosenIndex: number | null
): Promise<{ assessmentId: string; questionId: string; chosenIndex: number | null }> {
  const assessment = await store.assessment.findFirst({
    where: { id: assessmentId, userId },
    select: { id: true, status: true },
  });

  if (!assessment) {
    throw new AssessmentNotFoundError();
  }
  if (assessment.status !== "IN_PROGRESS") {
    throw new AssessmentStateError();
  }

  const updated = await store.assessmentAnswer.updateMany({
    where: { assessmentId, questionId },
    data: { chosenIndex },
  });

  if (updated.count === 0) {
    throw new AssessmentNotFoundError("Question does not belong to this assessment.");
  }

  return { assessmentId, questionId, chosenIndex };
}

export async function abandonAssessment(
  store: QuizStore,
  userId: string,
  assessmentId: string
): Promise<{ id: string; status: "ABANDONED" }> {
  const updated = await store.assessment.updateMany({
    where: { id: assessmentId, userId, status: "IN_PROGRESS" },
    data: { status: "ABANDONED" },
  });

  if (updated.count !== 1) {
    const existing = await store.assessment.findFirst({
      where: { id: assessmentId, userId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new AssessmentNotFoundError();
    }
    throw new AssessmentStateError("Assessment is already finalized.");
  }

  return { id: assessmentId, status: "ABANDONED" };
}

const SKILLS_CATALOG_TTL_MS = 5 * 60 * 1000;
let cachedCatalogData: SkillCatalogItemDto[] | null = null;
let cachedCatalogExpiresAt = 0;

export function invalidateSkillsCatalogCache(): void {
  cachedCatalogData = null;
  cachedCatalogExpiresAt = 0;
}

export async function listSkillsCatalog(
  store: QuizStore
): Promise<SkillCatalogItemDto[]> {
  return store.skill.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: {
      topics: {
        where: { approved: true },
        orderBy: [{ level: "asc" }, { name: "asc" }],
        select: { id: true, level: true, name: true },
      },
    },
  });
}

/**
 * Returns the cached skills catalog (5-minute TTL, invalidated on curriculum writes)
 * for HTTP read paths where skills/topics rarely change.
 */
export async function getCachedSkillsCatalog(
  store: QuizStore
): Promise<SkillCatalogItemDto[]> {
  const now = Date.now();
  if (cachedCatalogData && now < cachedCatalogExpiresAt) {
    return cachedCatalogData;
  }

  const skills = await listSkillsCatalog(store);
  cachedCatalogData = skills;
  cachedCatalogExpiresAt = now + SKILLS_CATALOG_TTL_MS;
  return skills;
}
