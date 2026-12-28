import type { SkillLevel } from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import { invokeStructuredAi } from "./ai-orchestrator.engine";
import type { FetchLike } from "./ai-provider.service";
import { runQuestionGenerationPipeline } from "./question-pipeline.engine";
import { StudyNotesResponseSchema, type StudyNotesResponse } from "./ai.schema";
import type { AiStore } from "./ai.types";

export interface RefillTopicTarget {
  topicId: string;
  topicName: string;
  skillId: string;
  level: SkillLevel;
}

export interface GenerateNotesInput {
  topicId: string;
  topicName: string;
  skillName: string;
  level: SkillLevel;
  missedQuestionTexts?: string[];
  env?: NodeJS.ProcessEnv;
  fetchFn?: FetchLike;
}

const inFlightTopicRefills = new Set<string>();
const topicLastRefillAt = new Map<string, number>();
const userRefillHistory = new Map<string, number[]>();
const inFlightNotes = new Map<string, Promise<any | null>>();

export function resetRefillGuardsForTests(): void {
  inFlightTopicRefills.clear();
  topicLastRefillAt.clear();
  userRefillHistory.clear();
  inFlightNotes.clear();
}

function canUserTriggerRefill(userId: string, nowMs: number): boolean {
  const cutoff = nowMs - SYSTEM_CONFIG.USER_REFILL_WINDOW_MS;
  const recent = (userRefillHistory.get(userId) ?? []).filter(
    (ts) => ts > cutoff
  );
  userRefillHistory.set(userId, recent);
  return recent.length < SYSTEM_CONFIG.USER_REFILL_MAX_PER_WINDOW;
}

function recordUserRefill(userId: string, nowMs: number): void {
  const cutoff = nowMs - SYSTEM_CONFIG.USER_REFILL_WINDOW_MS;
  const recent = (userRefillHistory.get(userId) ?? []).filter(
    (ts) => ts > cutoff
  );
  recent.push(nowMs);
  userRefillHistory.set(userId, recent);
}

/**
 * Checks whether a topic's unseen `ACTIVE`/`VERIFIED` pool for `userId` has dropped
 * below `MIN_QUESTIONS_PER_TOPIC_POOL` (8), and if so triggers a non-blocking
 * background refill protected by:
 * 1. In-flight per-topic lock
 * 2. 10-minute per-topic cooldown
 * 3. Global ACTIVE/VERIFIED pool cap per topic (24)
 * 4. Per-user rolling refill budget (3/hour)
 */
export async function scheduleLowPoolRefills(
  store: Partial<AiStore>,
  userId: string,
  topics: RefillTopicTarget[],
  env?: NodeJS.ProcessEnv,
  fetchFn?: FetchLike
): Promise<void> {
  if (
    !store.aiLog ||
    !store.question?.count ||
    !store.topic?.findFirst ||
    !store.assessmentAnswer
  ) {
    return;
  }

  const aiStore = store as AiStore;
  const nowMs = Date.now();
  if (!canUserTriggerRefill(userId, nowMs)) {
    return;
  }

  const seenRows: Array<{ questionId: string }> =
    await aiStore.assessmentAnswer.findMany({
      where: {
        chosenIndex: { not: null },
        assessment: { userId, status: "COMPLETED" },
      },
      select: { questionId: true },
    });
  const seenIds = Array.from(new Set(seenRows.map((r) => r.questionId)));

  const prefiltered = topics.filter((target) => {
    const topicKey = `${target.topicId}::${target.level}`;
    if (inFlightTopicRefills.has(topicKey)) return false;
    const lastRefill = topicLastRefillAt.get(topicKey) ?? 0;
    return Date.now() - lastRefill >= SYSTEM_CONFIG.TOPIC_REFILL_COOLDOWN_MS;
  });

  if (prefiltered.length === 0) {
    return;
  }

  // Batch count checks in parallel instead of sequential per-topic queries
  const poolChecks = await Promise.all(
    prefiltered.map(async (target) => {
      const [totalActive, unseenActive] = await Promise.all([
        aiStore.question.count({
          where: {
            topicId: target.topicId,
            status: { in: ["ACTIVE", "VERIFIED"] },
          },
        }),
        aiStore.question.count({
          where: {
            topicId: target.topicId,
            status: { in: ["ACTIVE", "VERIFIED"] },
            ...(seenIds.length > 0 ? { id: { notIn: seenIds } } : {}),
          },
        }),
      ]);
      return { target, totalActive, unseenActive };
    })
  );

  for (const { target, totalActive, unseenActive } of poolChecks) {
    if (!canUserTriggerRefill(userId, Date.now())) {
      break;
    }

    const topicKey = `${target.topicId}::${target.level}`;
    if (inFlightTopicRefills.has(topicKey)) {
      continue;
    }

    if (
      totalActive >= SYSTEM_CONFIG.MAX_ACTIVE_QUESTIONS_PER_TOPIC ||
      unseenActive >= SYSTEM_CONFIG.MIN_QUESTIONS_PER_TOPIC_POOL
    ) {
      continue;
    }

    inFlightTopicRefills.add(topicKey);
    let launchedBackgroundRefill = false;
    try {
      const topicRow = await aiStore.topic.findFirst({
        where: { id: target.topicId },
        select: {
          name: true,
          skill: { select: { name: true } },
        },
      });
      if (!topicRow) {
        continue;
      }

      topicLastRefillAt.set(topicKey, Date.now());
      recordUserRefill(userId, Date.now());

      // Non-blocking background refill (wrapped in try/finally)
      void runQuestionGenerationPipeline({
        store: aiStore,
        topicId: target.topicId,
        topicName: topicRow.name ?? target.topicName,
        skillName: topicRow.skill?.name ?? "Software Engineering",
        level: target.level,
        count: 4,
        env,
        fetchFn,
      })
        .catch(() => undefined)
        .finally(() => {
          inFlightTopicRefills.delete(topicKey);
        });
      launchedBackgroundRefill = true;
    } finally {
      if (!launchedBackgroundRefill) {
        inFlightTopicRefills.delete(topicKey);
      }
    }
  }
}

export function formatStudyNotesMarkdown(notes: StudyNotesResponse): string {
  const sections: string[] = [
    `## Summary\n${notes.summary}`,
    `## Key Concepts\n${notes.keyConcepts.map((c) => `- ${c}`).join("\n")}`,
    `## Common Issues & Mistakes\n${notes.commonIssues.map((c) => `- ${c}`).join("\n")}`,
    `## Focus Learning Suggestions\n${notes.focusSuggestions.map((s) => `- ${s}`).join("\n")}`,
    `## Practical Examples\n${notes.practicalExamples.map((ex) => `- ${ex}`).join("\n")}`,
  ];
  return sections.join("\n\n");
}

/**
 * Generates study notes + common issues + focus learning suggestions once per
 * `(topicId, level)` using `StudyNotesResponseSchema`, caches in `Resource`,
 * and coalesces concurrent in-flight requests. Returns `null` if offline.
 */
export async function generateAndCacheStudyNotes(
  store: Partial<AiStore>,
  input: GenerateNotesInput
): Promise<any | null> {
  if (!store.aiLog || !store.resource) {
    return null;
  }

  const aiStore = store as AiStore;
  const cacheKey = `${input.topicId}::${input.level}`;
  const existingFlight = inFlightNotes.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const missedContext =
    input.missedQuestionTexts && input.missedQuestionTexts.length > 0
      ? `\nRecent missed concepts in this topic:\n${input.missedQuestionTexts
          .slice(0, 3)
          .map((q) => `- ${q}`)
          .join("\n")}`
      : "";

  const work = (async () => {
    const result = await invokeStructuredAi({
      store: aiStore,
      task: "study_notes",
      endpoint: "study_notes",
      promptVersion: "v1",
      systemPrompt:
        "You are a senior software engineer mentoring a learner who just missed questions on this topic. Write high-signal, genuinely worth-reading study notes. Every bullet in keyConcepts, commonIssues, and focusSuggestions should be a crisp 1-2 line mini-paragraph with real intuition (not vague 3-word labels). Include concrete code/behavior examples in practicalExamples. Return strictly valid JSON.",
      userPrompt: `Write high-quality remediation study notes for skill "${input.skillName}", topic "${input.topicName}", level "${input.level}".${missedContext}
Requirements:
- "title": Clear, specific topic title.
- "summary": 2-3 crisp sentences explaining what this concept does, why it matters, and how it works under the hood.
- "keyConcepts": 3-5 items, each formatted as "**Concept:** 1-2 clear lines explaining the rule or mechanism."
- "commonIssues": 2-4 real mistakes developers make on this topic, each 1-2 lines explaining what goes wrong and why.
- "focusSuggestions": 2-4 specific, actionable things to practice or verify before retaking the 5-question quiz (1-2 lines each).
- "practicalExamples": 1-3 concrete, realistic mini-examples (code snippet or input -> output trace) showing correct usage or a common pitfall fix.
Return strictly valid JSON: { "title": string, "summary": string, "keyConcepts": string[], "commonIssues": string[], "focusSuggestions": string[], "practicalExamples": string[] }.`,
      schema: StudyNotesResponseSchema,
      env: input.env,
      fetchFn: input.fetchFn,
    });

    if (!result) {
      return null;
    }

    const content = formatStudyNotesMarkdown(result.data);
    return aiStore.resource.create({
      data: {
        topicId: input.topicId,
        level: input.level,
        type: "NOTES",
        title: result.data.title,
        content,
        metadata: {
          provider: result.provider,
          model: result.model,
        },
        source: "AI",
        pinned: false,
        hidden: false,
      },
      select: {
        id: true,
        topicId: true,
        level: true,
        type: true,
        title: true,
        content: true,
        metadata: true,
        source: true,
        pinned: true,
        createdAt: true,
      },
    });
  })();

  inFlightNotes.set(cacheKey, work);
  try {
    return await work;
  } finally {
    inFlightNotes.delete(cacheKey);
  }
}
