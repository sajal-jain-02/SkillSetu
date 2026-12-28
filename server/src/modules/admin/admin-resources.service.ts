import {
  warmupYouTubeVideos,
  type YouTubeWarmupResult,
} from "../remediation/youtube-warmup.service";
import {
  AdminNotFoundError,
  AdminValidationError,
  type AdminResourceRow,
  type AdminResourcesStore,
  type CreateManualNoteInput,
  type ListAdminResourcesFilter,
  type RefreshTopicVideosInput,
  type UpdateAdminResourceInput,
} from "./admin.types";

export async function listAdminResources(
  store: AdminResourcesStore,
  filters: ListAdminResourcesFilter = {}
): Promise<AdminResourceRow[]> {
  return store.resource.findMany({
    where: {
      ...(filters.topicId ? { topicId: filters.topicId } : {}),
      ...(filters.level ? { level: filters.level } : {}),
      ...(filters.type ? { type: filters.type } : {}),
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
  });
}

export async function updateAdminResource(
  store: AdminResourcesStore,
  resourceId: string,
  input: UpdateAdminResourceInput
): Promise<AdminResourceRow> {
  const existing = await store.resource.findUnique({
    where: { id: resourceId },
    select: { id: true },
  });
  if (!existing) {
    throw new AdminNotFoundError("Resource not found.");
  }

  return store.resource.update({
    where: { id: resourceId },
    data: {
      ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
      ...(input.hidden !== undefined ? { hidden: input.hidden } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content.trim() } : {}),
    },
  });
}

export async function createManualNote(
  store: AdminResourcesStore,
  input: CreateManualNoteInput
): Promise<AdminResourceRow> {
  const topic = await store.topic.findUnique({
    where: { id: input.topicId },
    select: { id: true, level: true },
  });
  if (!topic) {
    throw new AdminNotFoundError("Topic not found.");
  }

  if (input.level !== topic.level) {
    throw new AdminValidationError(
      `Level mismatch: topic belongs to ${topic.level}, got ${input.level}.`
    );
  }

  return store.resource.create({
    data: {
      topicId: input.topicId,
      level: topic.level,
      type: "NOTES",
      source: "MANUAL",
      title: input.title.trim(),
      content: input.content.trim(),
      pinned: input.pinned ?? false,
      hidden: false,
    },
  });
}

export async function refreshTopicVideos(
  store: AdminResourcesStore,
  input: RefreshTopicVideosInput,
  options: { apiKey?: string; fetchFn?: typeof fetch } = {}
): Promise<YouTubeWarmupResult> {
  const topic = await store.topic.findUnique({
    where: { id: input.topicId },
    select: { id: true, level: true },
  });
  if (!topic) {
    throw new AdminNotFoundError("Topic not found.");
  }

  if (input.level !== undefined && input.level !== topic.level) {
    throw new AdminValidationError(
      `Level mismatch: topic belongs to ${topic.level}, got ${input.level}.`
    );
  }

  return warmupYouTubeVideos(store, {
    apiKey: options.apiKey ?? process.env.YOUTUBE_API_KEY,
    fetchFn: options.fetchFn,
    topicId: input.topicId,
    level: topic.level,
    force: input.force,
  });
}
