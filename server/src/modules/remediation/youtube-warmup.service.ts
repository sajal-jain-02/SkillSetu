import type { SkillLevel } from "@prisma/client";

const YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (match) => {
    return HTML_ENTITIES[match] ?? match;
  });
}

export interface WarmupTopicRow {
  id: string;
  name: string;
  level: SkillLevel;
  skill: { name: string };
}

export interface YouTubeWarmupStore {
  topic: {
    findMany(args: {
      where?: {
        id?: string;
        level?: SkillLevel;
      };
      select: {
        id: true;
        name: true;
        level: true;
        skill: { select: { name: true } };
      };
    }): Promise<WarmupTopicRow[]>;
  };
  resource: {
    count(args: any): Promise<number>;
    create(args: any): Promise<any>;
  };
}

export interface YouTubeWarmupOptions {
  apiKey?: string;
  fetchFn?: typeof fetch;
  logger?: (msg: string) => void;
  topicId?: string;
  level?: SkillLevel;
  force?: boolean;
  limit?: number;
}

export interface YouTubeWarmupResult {
  skipped: boolean;
  reason?: string;
  topicsProcessed: number;
  topicsSkipped: number;
  videosCached: number;
}

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: Record<string, unknown>;
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

/**
 * Administrative YouTube Data API v3 pre-fetch warm-up service.
 * Caches up to 2 embeddable videos per `(topicId, level)` into `Resource` rows
 * so learner gap remediation remains 100% offline-survivable with zero live quota usage.
 */
export async function warmupYouTubeVideos(
  store: YouTubeWarmupStore,
  options: YouTubeWarmupOptions = {}
): Promise<YouTubeWarmupResult> {
  const logger = options.logger ?? ((msg: string) => console.log(msg));
  const apiKey = options.apiKey?.trim();

  if (!apiKey) {
    logger("[videos:warmup] Skipping: YOUTUBE_API_KEY is not configured.");
    return {
      skipped: true,
      reason: "YOUTUBE_API_KEY is not set",
      topicsProcessed: 0,
      topicsSkipped: 0,
      videosCached: 0,
    };
  }

  const fetchFn = options.fetchFn ?? fetch;
  const where =
    options.topicId || options.level
      ? {
          ...(options.topicId ? { id: options.topicId } : {}),
          ...(options.level ? { level: options.level } : {}),
        }
      : undefined;

  const topics = await store.topic.findMany({
    ...(where ? { where } : {}),
    select: {
      id: true,
      name: true,
      level: true,
      skill: { select: { name: true } },
    },
  });

  let topicsProcessed = 0;
  let topicsSkipped = 0;
  let videosCached = 0;

  for (const topic of topics) {
    if (
      typeof options.limit === "number" &&
      options.limit > 0 &&
      topicsProcessed >= options.limit
    ) {
      logger(
        `[videos:warmup] Reached batch limit (${options.limit}). Stopping cleanly so remaining topics can resume later.`
      );
      break;
    }

    if (!options.force) {
      const existingCount = await store.resource.count({
        where: {
          topicId: topic.id,
          level: topic.level,
          type: "VIDEO",
          hidden: false,
        },
      });

      if (existingCount > 0) {
        topicsSkipped += 1;
        continue;
      }
    }

    topicsProcessed += 1;

    const params = new URLSearchParams({
      part: "snippet",
      q: `${topic.skill.name} ${topic.name} ${topic.level} tutorial practical`,
      type: "video",
      videoEmbeddable: "true",
      safeSearch: "strict",
      maxResults: "2",
      key: apiKey,
    });

    const response = await fetchFn(`${YOUTUBE_SEARCH_URL}?${params.toString()}`);
    if (!response.ok) {
      if (response.status === 403 || response.status === 429) {
        logger(
          `[videos:warmup] Stopping cleanly on YouTube quota/rate response (${response.status}) after ${topicsProcessed - 1} processed topics. Re-run tomorrow to continue.`
        );
        return {
          skipped: false,
          reason: `Stopped on YouTube status ${response.status}`,
          topicsProcessed: topicsProcessed - 1,
          topicsSkipped,
          videosCached,
        };
      }
      throw new Error(
        `YouTube API request failed (${response.status}) for topic "${topic.name}"`
      );
    }

    const payload = (await response.json()) as YouTubeSearchResponse;
    const validItems = (payload.items ?? [])
      .filter((item) => typeof item.id?.videoId === "string" && item.id.videoId.trim().length > 0)
      .slice(0, 2);

    for (const item of validItems) {
      const videoId = item.id!.videoId!.trim();
      const rawTitle =
        item.snippet?.title?.trim() || `${topic.skill.name} ${topic.name} Tutorial`;
      const title = decodeHtmlEntities(rawTitle);
      const channelTitle = decodeHtmlEntities(item.snippet?.channelTitle?.trim() || "");
      const thumbnails = item.snippet?.thumbnails ?? null;

      await store.resource.create({
        data: {
          topicId: topic.id,
          level: topic.level,
          type: "VIDEO",
          source: "YOUTUBE",
          title,
          content: videoId,
          metadata: {
            channelTitle,
            thumbnails,
          },
          pinned: false,
          hidden: false,
        },
      });
      videosCached += 1;
    }
  }

  logger(
    `[videos:warmup] Done: processed=${topicsProcessed}, skipped=${topicsSkipped}, cached=${videosCached}`
  );

  return {
    skipped: false,
    topicsProcessed,
    topicsSkipped,
    videosCached,
  };
}
