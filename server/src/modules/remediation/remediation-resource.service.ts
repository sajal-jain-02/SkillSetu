import { generateAndCacheStudyNotes } from "../ai/ai-refill.service";
import type { AiStore } from "../ai/ai.types";
import {
  RemediationNotFoundError,
  type GapResourceDto,
  type RemediationStore,
} from "./remediation.types";

function sortNotesPinnedFirst(items: GapResourceDto[]): GapResourceDto[] {
  return [...items].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) {
      return bTime - aTime;
    }
    return 0;
  });
}

/**
 * Loads study notes (`type = NOTES`) and cached YouTube videos (`type = VIDEO`)
 * for a user-owned gap's `(topicId, level)`:
 * 1. Returns cached `MANUAL` and `AI` notes (pinned first) + cached `VIDEO` rows immediately if AI notes are present.
 * 2. Otherwise generates AI notes + common issues + focus suggestions once via Gemini
 *    (using recent missed question context), caches them in PostgreSQL, and keeps any
 *    existing `MANUAL` notes alongside them (pinned first).
 * 3. Falls back cleanly to cached notes + cached `VIDEO` rows when offline or unconfigured.
 * Zero live YouTube API calls are ever made here.
 */
export async function getGapResources(
  store: RemediationStore,
  userId: string,
  gapId: string
): Promise<GapResourceDto[]> {
  const gap = await store.competencyGap.findFirst({
    where: { id: gapId, userId },
    select: {
      topicId: true,
      topic: {
        select: {
          name: true,
          level: true,
          skill: { select: { name: true } },
        },
      },
    },
  });

  if (!gap) {
    throw new RemediationNotFoundError();
  }

  const allCached: Array<GapResourceDto & { hidden?: boolean }> =
    await store.resource.findMany({
      where: {
        topicId: gap.topicId,
        level: gap.topic.level,
        type: { in: ["NOTES", "VIDEO"] },
      },
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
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
        hidden: true,
        createdAt: true,
      },
    });

  const hasAnyAiNote = allCached.some(
    (r) => r.type === "NOTES" && r.source === "AI"
  );
  const visible: GapResourceDto[] = allCached
    .filter((r) => r.hidden !== true)
    .map(({ hidden: _hidden, ...rest }) => rest);

  const notes = visible.filter((r) => r.type === "NOTES");
  const videos = visible.filter((r) => r.type === "VIDEO");
  const manualNotes = notes.filter((r) => r.source === "MANUAL");
  const cachedAi = notes.filter((r) => r.source === "AI");

  if (cachedAi.length > 0 || hasAnyAiNote) {
    return [...sortNotesPinnedFirst([...manualNotes, ...cachedAi]), ...videos];
  }

  let missedQuestionTexts: string[] = [];
  if (store.aiLog && store.resource?.create && store.assessmentAnswer?.findMany) {
    const missed = await store.assessmentAnswer.findMany({
      where: {
        isCorrect: false,
        question: { topicId: gap.topicId },
        assessment: { userId, status: "COMPLETED" },
      },
      orderBy: { assessment: { submittedAt: "desc" } },
      take: 3,
      select: { questionTextSnapshot: true },
    });
    if (Array.isArray(missed)) {
      missedQuestionTexts = missed.map(
        (m: { questionTextSnapshot: string }) => m.questionTextSnapshot
      );
    }
  }

  const generated = await generateAndCacheStudyNotes(
    store as Partial<AiStore>,
    {
      topicId: gap.topicId,
      topicName: gap.topic.name ?? "Topic",
      skillName: gap.topic.skill?.name ?? "Software Engineering",
      level: gap.topic.level,
      missedQuestionTexts,
    }
  );

  const selectedNotes = generated
    ? sortNotesPinnedFirst([...manualNotes, generated])
    : sortNotesPinnedFirst(notes);
  return [...selectedNotes, ...videos];
}
