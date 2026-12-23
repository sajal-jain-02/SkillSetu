import type { SkillLevel } from "@prisma/client";
import { AI_CONFIG } from "../../../config/ai";
import { invokeStructuredAi } from "./ai-orchestrator.engine";
import type { FetchLike } from "./ai-provider.service";
import {
  QuestionsResponseSchema,
  SolveCheckResponseSchema,
} from "./ai.schema";
import type {
  AiStore,
  GeneratedQuestionDraft,
  PipelineSummary,
} from "./ai.types";

export interface RunQuestionPipelineOptions {
  store: AiStore;
  topicId: string;
  topicName: string;
  skillName: string;
  level: SkillLevel;
  count: number;
  env?: NodeJS.ProcessEnv;
  fetchFn?: FetchLike;
}

const LEVEL_RUBRICS: Record<SkillLevel, string> = {
  BEGINNER:
    "Focus strictly on core fundamentals, everyday syntax, basic definitions, and straightforward mental models. Do NOT ask trick questions, obscure edge-case gotchas, or internal runtime/memory mechanics.",
  INTERMEDIATE:
    "Focus on practical day-to-day engineering scenarios, debugging common bugs, standard framework hooks/APIs, query/data modeling, and clear pattern tradeoffs.",
  ADVANCED:
    "Focus on engine internals, concurrency and memory models, distributed system tradeoffs, performance optimization, execution plans, and nuanced security attack/mitigation mechanics.",
};

function matchesRequestedLevel(
  returnedDifficulty: string | undefined,
  requestedLevel: SkillLevel
): boolean {
  if (!returnedDifficulty) return true;
  const normalized = returnedDifficulty.trim().toUpperCase();
  if (!normalized) return true;
  return normalized === requestedLevel;
}

/**
 * 2-Stage Question Generation Pipeline (§A3, §C1, §C2):
 * 1. Generates MCQs and saves them with `status = "DRAFT"`, `source = "AI"`.
 * 2. Runs Stage 2 Independent Solve Check (without `correctIndex` or `explanation`,
 *    preferring the opposite provider) to promote verified questions to `ACTIVE`
 *    or flag disagreements/ambiguities as `NEEDS_REVIEW`.
 */
export async function runQuestionGenerationPipeline(
  options: RunQuestionPipelineOptions
): Promise<PipelineSummary> {
  const {
    store,
    topicId,
    topicName,
    skillName,
    level,
    count,
    env,
    fetchFn,
  } = options;

  const rubric = LEVEL_RUBRICS[level];
  const genResult = await invokeStructuredAi({
    store,
    task: "questions",
    endpoint: "generate_questions",
    promptVersion: "v2",
    systemPrompt:
      "You are an expert technical assessment author. Generate accurate, unambiguous multiple-choice questions with 4 distinct options and a concise explanation calibrated strictly to the requested difficulty rubric. Return strictly valid JSON.",
    userPrompt: `Generate ${count} multiple-choice questions for skill "${skillName}", topic "${topicName}", at difficulty level "${level}".
Difficulty Calibration Rule for ${level}: ${rubric}
Return JSON: { "questions": [{ "text": string, "options": [string, string, string, string], "correctIndex": 0|1|2|3, "explanation": string, "difficulty": "${level}" }] }.`,
    schema: QuestionsResponseSchema,
    env,
    fetchFn,
  });

  if (!genResult) {
    return {
      requested: count,
      generated: 0,
      activated: 0,
      needsReview: 0,
      skippedOffline: true,
    };
  }

  const validItems = genResult.data.questions
    .filter((q) => matchesRequestedLevel(q.difficulty, level))
    .slice(0, count);

  const drafts: GeneratedQuestionDraft[] = [];
  for (const item of validItems) {
    const created: GeneratedQuestionDraft = await store.question.create({
      data: {
        topicId,
        text: item.text,
        options: item.options,
        correctIndex: item.correctIndex,
        explanation: item.explanation,
        source: "AI",
        status: "DRAFT",
      },
      select: {
        id: true,
        topicId: true,
        status: true,
        text: true,
        options: true,
        correctIndex: true,
        explanation: true,
      },
    });
    drafts.push(created);
  }

  let activated = 0;
  let needsReview = 0;

  for (const draft of drafts) {
    // Stage 2 Independent Solve Check: never send correctIndex or explanation (§C2)
    const solveResult = await invokeStructuredAi({
      store,
      task: "solve_check",
      endpoint: "solve_check",
      promptVersion: "v1",
      systemPrompt:
        "You are an independent technical reviewer. Solve the MCQ from scratch and check if more than one option could be valid or if the wording is ambiguous. Return strictly valid JSON.",
      userPrompt: `Question: ${draft.text}\nOptions:\n0: ${draft.options[0]}\n1: ${draft.options[1]}\n2: ${draft.options[2]}\n3: ${draft.options[3]}\nReturn JSON: { "selectedIndex": 0|1|2|3, "isAmbiguous": boolean, "reasoning": string }.`,
      schema: SolveCheckResponseSchema,
      preferDifferentFrom: AI_CONFIG.SOLVE_CHECK.preferDifferentProvider
        ? genResult.provider
        : undefined,
      env,
      fetchFn,
    });

    if (!solveResult) {
      // Leave as DRAFT if Stage 2 could not run offline; never promote unverified questions
      continue;
    }

    const agrees =
      solveResult.data.selectedIndex === draft.correctIndex &&
      !solveResult.data.isAmbiguous;

    const nextStatus = agrees ? "ACTIVE" : "NEEDS_REVIEW";
    await store.question.update({
      where: { id: draft.id },
      data: { status: nextStatus },
    });

    if (nextStatus === "ACTIVE") {
      activated += 1;
    } else {
      needsReview += 1;
    }
  }

  return {
    requested: count,
    generated: drafts.length,
    activated,
    needsReview,
    skippedOffline: false,
  };
}
