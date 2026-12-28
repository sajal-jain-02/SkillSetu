import { SYSTEM_CONFIG } from "../../../config/constants";
import { generateOptionOrder, shuffleArray } from "./quiz-shuffle.util";
import {
  InsufficientQuestionsError,
  InvalidSkillSelectionError,
  type QuizQuestionRecord,
  type QuizStore,
  type QuizTopicRecord,
  type StartAssessmentInput,
} from "./quiz.types";

export interface ComposedQuestionItem {
  question: QuizQuestionRecord;
  topic: QuizTopicRecord;
  questionOrder: number;
  optionOrder: number[];
}

/**
 * Composes an offline-capable randomized quiz from ACTIVE and VERIFIED questions
 * (zero synchronous AI calls per §C1).
 *
 * - "Seen" means `chosenIndex IS NOT NULL` in a `COMPLETED` assessment (§B3).
 * - `SINGLE`: up to `QUESTIONS_PER_TOPIC_FULL` (2) per approved topic, unseen first.
 * - `ALL_IN_ONE`: up to `ALL_IN_ONE_QUESTIONS_PER_SKILL` (6) per skill, distributed
 *   round-robin across topics ordered least-recently-tested first (§B5).
 */
export async function composeQuiz(
  store: QuizStore,
  userId: string,
  input: StartAssessmentInput,
  rng: () => number = Math.random
): Promise<ComposedQuestionItem[]> {
  const approvedTopics: QuizTopicRecord[] = await store.topic.findMany({
    where: {
      approved: true,
      OR: input.skills.map((s) => ({ skillId: s.skillId, level: s.level })),
    },
    select: { id: true, skillId: true, level: true, name: true },
  });

  const topicsBySkillKey = new Map<string, QuizTopicRecord[]>();
  const topicById = new Map<string, QuizTopicRecord>();

  for (const topic of approvedTopics) {
    topicById.set(topic.id, topic);
    const key = `${topic.skillId}::${topic.level}`;
    const list = topicsBySkillKey.get(key) ?? [];
    list.push(topic);
    topicsBySkillKey.set(key, list);
  }

  for (const selection of input.skills) {
    const key = `${selection.skillId}::${selection.level}`;
    if (!topicsBySkillKey.has(key)) {
      throw new InvalidSkillSelectionError(
        `No approved topics found for skill ${selection.skillId} at level ${selection.level}.`
      );
    }
  }

  const eligibleQuestions = await store.question.findMany({
    where: {
      topicId: { in: approvedTopics.map((t) => t.id) },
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

  const history = await store.assessmentAnswer.findMany({
    where: {
      chosenIndex: { not: null },
      assessment: { userId, status: "COMPLETED" },
    },
    select: {
      questionId: true,
      question: { select: { topicId: true } },
      assessment: { select: { submittedAt: true } },
    },
  });

  const seenQuestionIds = new Set<string>();
  const topicLastTestedAt = new Map<string, number>();

  for (const row of history) {
    seenQuestionIds.add(row.questionId);
    if (row.assessment.submittedAt) {
      const ts = row.assessment.submittedAt.getTime();
      const prev = topicLastTestedAt.get(row.question.topicId);
      if (prev === undefined || ts > prev) {
        topicLastTestedAt.set(row.question.topicId, ts);
      }
    }
  }

  const questionsByTopic = new Map<string, QuizQuestionRecord[]>();
  for (const q of eligibleQuestions) {
    const list = questionsByTopic.get(q.topicId) ?? [];
    list.push(q);
    questionsByTopic.set(q.topicId, list);
  }

  const selected: Array<{ question: QuizQuestionRecord; topic: QuizTopicRecord }> =
    [];
  const selectedIds = new Set<string>();

  if (input.mode === "SINGLE") {
    const selection = input.skills[0];
    const topics = topicsBySkillKey.get(`${selection.skillId}::${selection.level}`) ?? [];

    for (const topic of topics) {
      const pool = questionsByTopic.get(topic.id) ?? [];
      const unseen = shuffleArray(
        pool.filter((q) => !seenQuestionIds.has(q.id) && !selectedIds.has(q.id)),
        rng
      );
      const seenFallback = shuffleArray(
        pool.filter((q) => seenQuestionIds.has(q.id) && !selectedIds.has(q.id)),
        rng
      );

      const ordered = [...unseen, ...seenFallback].slice(
        0,
        SYSTEM_CONFIG.QUESTIONS_PER_TOPIC_FULL
      );
      for (const q of ordered) {
        selectedIds.add(q.id);
        selected.push({ question: q, topic });
      }
    }
  } else {
    for (const selection of input.skills) {
      const rawTopics =
        topicsBySkillKey.get(`${selection.skillId}::${selection.level}`) ?? [];
      // Randomize first so equal timestamps break ties randomly (§B5)
      const sortedTopics = shuffleArray(rawTopics, rng).sort((a, b) => {
        const aTime = topicLastTestedAt.get(a.id) ?? -Infinity;
        const bTime = topicLastTestedAt.get(b.id) ?? -Infinity;
        return aTime - bTime;
      });

      const topicQueues = sortedTopics.map((topic) => {
        const pool = questionsByTopic.get(topic.id) ?? [];
        const unseen = shuffleArray(
          pool.filter((q) => !seenQuestionIds.has(q.id)),
          rng
        );
        const seen = shuffleArray(
          pool.filter((q) => seenQuestionIds.has(q.id)),
          rng
        );
        return { topic, queue: [...unseen, ...seen] };
      });

      let pickedForSkill = 0;
      let progress = true;
      while (
        pickedForSkill < SYSTEM_CONFIG.ALL_IN_ONE_QUESTIONS_PER_SKILL &&
        progress
      ) {
        progress = false;
        for (const bucket of topicQueues) {
          if (pickedForSkill >= SYSTEM_CONFIG.ALL_IN_ONE_QUESTIONS_PER_SKILL) {
            break;
          }
          while (bucket.queue.length > 0) {
            const candidate = bucket.queue.shift()!;
            if (!selectedIds.has(candidate.id)) {
              selectedIds.add(candidate.id);
              selected.push({ question: candidate, topic: bucket.topic });
              pickedForSkill += 1;
              progress = true;
              break;
            }
          }
        }
      }

      if (pickedForSkill === 0) {
        throw new InsufficientQuestionsError();
      }
    }
  }

  if (selected.length === 0) {
    throw new InsufficientQuestionsError();
  }

  const randomized = shuffleArray(selected, rng);
  return randomized.map((item, idx) => ({
    question: item.question,
    topic: item.topic,
    questionOrder: idx,
    optionOrder: generateOptionOrder(rng),
  }));
}
