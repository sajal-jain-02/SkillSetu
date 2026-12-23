import "dotenv/config";
import { PrismaClient, type SkillLevel } from "@prisma/client";
import { getActiveSlotCooldowns } from "../../src/modules/ai/ai-orchestrator.engine";
import { runQuestionGenerationPipeline } from "../../src/modules/ai/question-pipeline.engine";

interface CliArgs {
  target: number;
  batch: number;
  delayMs: number;
  skill?: string;
  level?: SkillLevel;
  dryRun: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    target: 8,
    batch: 4,
    delayMs: 1200,
    dryRun: false,
  };

  for (const raw of argv) {
    if (raw === "--dry-run") {
      args.dryRun = true;
    } else if (raw.startsWith("--target=")) {
      const val = Number(raw.slice("--target=".length));
      if (Number.isFinite(val) && val > 0) args.target = Math.floor(val);
    } else if (raw.startsWith("--batch=")) {
      const val = Number(raw.slice("--batch=".length));
      if (Number.isFinite(val) && val > 0) args.batch = Math.floor(val);
    } else if (raw.startsWith("--delayMs=")) {
      const val = Number(raw.slice("--delayMs=".length));
      if (Number.isFinite(val) && val >= 0) args.delayMs = Math.floor(val);
    } else if (raw.startsWith("--skill=")) {
      args.skill = raw.slice("--skill=".length).trim().toLowerCase();
    } else if (raw.startsWith("--level=")) {
      const lvl = raw.slice("--level=".length).trim().toUpperCase();
      if (lvl === "BEGINNER" || lvl === "INTERMEDIATE" || lvl === "ADVANCED") {
        args.level = lvl;
      }
    }
  }

  return args;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prisma = new PrismaClient();

  try {
    const topics = await prisma.topic.findMany({
      where: {
        approved: true,
        ...(args.level ? { level: args.level } : {}),
      },
      orderBy: [
        { skill: { name: "asc" } },
        { level: "asc" },
        { name: "asc" },
      ],
      select: {
        id: true,
        name: true,
        level: true,
        skill: { select: { name: true } },
      },
    });

    const filteredTopics = args.skill
      ? topics.filter((t) =>
          t.skill.name.toLowerCase().includes(args.skill!)
        )
      : topics;

    const existingCounts = await prisma.question.groupBy({
      by: ["topicId"],
      where: {
        topicId: { in: filteredTopics.map((t) => t.id) },
        status: { in: ["ACTIVE", "VERIFIED"] },
      },
      _count: { _all: true },
    });

    const countByTopic = new Map(
      existingCounts.map((row) => [row.topicId, row._count._all])
    );

    const pending = filteredTopics
      .map((topic) => ({
        ...topic,
        currentActive: countByTopic.get(topic.id) ?? 0,
      }))
      .filter((t) => t.currentActive < args.target);

    console.log(
      `[bank:fill] Matching topics: ${filteredTopics.length} | Already >= ${args.target} ACTIVE: ${
        filteredTopics.length - pending.length
      } | Pending: ${pending.length}`
    );

    if (args.dryRun || pending.length === 0) {
      for (const item of pending.slice(0, 20)) {
        console.log(
          `  - [DRY RUN] ${item.skill.name} / ${item.name} (${item.level}): ${item.currentActive}/${args.target}`
        );
      }
      if (pending.length > 20) {
        console.log(`  ... and ${pending.length - 20} more topics.`);
      }
      return;
    }

    let totalActivated = 0;
    let totalNeedsReview = 0;
    let consecutiveOffline = 0;

    for (let idx = 0; idx < pending.length; idx += 1) {
      const topic = pending[idx];
      let activeCount = topic.currentActive;
      let attemptsForTopic = 0;

      while (activeCount < args.target && attemptsForTopic < 4) {
        attemptsForTopic += 1;
        const needed = Math.min(args.batch, args.target - activeCount);

        const summary = await runQuestionGenerationPipeline({
          store: prisma,
          topicId: topic.id,
          topicName: topic.name,
          skillName: topic.skill.name,
          level: topic.level,
          count: needed,
        });

        if (summary.skippedOffline) {
          const activeCooldowns = Object.values(getActiveSlotCooldowns());
          const soonestUntil =
            activeCooldowns.length > 0 ? Math.min(...activeCooldowns) : null;
          const waitMs = soonestUntil !== null ? soonestUntil - Date.now() : -1;

          if (soonestUntil !== null && waitMs > 0 && waitMs <= 180_000) {
            const sleepMs = waitMs + 1500;
            console.log(
              `[bank:fill] All slots hit short rate-limit window; waiting ${Math.ceil(
                sleepMs / 1000
              )}s before resuming ${topic.skill.name} — ${topic.name}...`
            );
            await sleep(sleepMs);
            attemptsForTopic -= 1;
            continue;
          }

          consecutiveOffline += 1;
          console.warn(
            `[bank:fill] (${idx + 1}/${pending.length}) ${topic.skill.name} — ${topic.name} (${topic.level}): AI keys unavailable/exhausted.`
          );
          if (consecutiveOffline >= 3) {
            console.error(
              `[bank:fill] Stopping cleanly after ${consecutiveOffline} consecutive offline/exhausted calls. Re-run this command later to resume automatically.`
            );
            return;
          }
          break;
        }

        consecutiveOffline = 0;
        activeCount += summary.activated;
        totalActivated += summary.activated;
        totalNeedsReview += summary.needsReview;

        console.log(
          `[bank:fill] (${idx + 1}/${pending.length}) ${topic.skill.name} — ${topic.name} (${topic.level}): +${summary.activated} ACTIVE (${activeCount}/${args.target}), ${summary.needsReview} NEEDS_REVIEW`
        );

        await sleep(args.delayMs);
      }
    }

    console.log(
      `[bank:fill] Finished run: +${totalActivated} ACTIVE questions added, ${totalNeedsReview} flagged NEEDS_REVIEW.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[bank:fill] Failed:", err);
  process.exitCode = 1;
});
