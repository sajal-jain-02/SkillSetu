import { invalidateSkillsCatalogCache } from "../quiz/assessment.service";
import {
  AdminConflictError,
  AdminNotFoundError,
  AdminValidationError,
  type AdminCurriculumStore,
  type CreateSkillInput,
  type CreateTopicInput,
  type UpdateSkillInput,
  type UpdateTopicInput,
} from "./admin.types";

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

export async function getCurriculum(store: AdminCurriculumStore) {
  return store.skill.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      category: true,
      aliases: true,
      createdAt: true,
      topics: {
        orderBy: [{ level: "asc" }, { name: "asc" }],
        select: {
          id: true,
          skillId: true,
          level: true,
          name: true,
          approved: true,
          createdAt: true,
        },
      },
    },
  });
}

export async function createSkill(
  store: AdminCurriculumStore,
  input: CreateSkillInput
) {
  const normalizedAliases = (input.aliases ?? [])
    .map((a) => a.trim())
    .filter((a) => a.length > 0);

  try {
    const created = await store.skill.create({
      data: {
        name: input.name.trim(),
        category: input.category.trim(),
        aliases: normalizedAliases,
      },
    });
    invalidateSkillsCatalogCache();
    return created;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AdminConflictError(`Skill "${input.name.trim()}" already exists.`);
    }
    throw err;
  }
}

export async function updateSkill(
  store: AdminCurriculumStore,
  skillId: string,
  input: UpdateSkillInput
) {
  const existing = await store.skill.findUnique({
    where: { id: skillId },
    select: { id: true },
  });
  if (!existing) {
    throw new AdminNotFoundError("Skill not found.");
  }

  try {
    const updated = await store.skill.update({
      where: { id: skillId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.category !== undefined
          ? { category: input.category.trim() }
          : {}),
      },
    });
    invalidateSkillsCatalogCache();
    return updated;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AdminConflictError(`Skill "${input.name?.trim()}" already exists.`);
    }
    throw err;
  }
}

export async function addSkillAlias(
  store: AdminCurriculumStore,
  skillId: string,
  alias: string
) {
  const trimmed = alias.trim();
  if (!trimmed) {
    throw new AdminValidationError("Alias cannot be empty.");
  }

  const allSkills = await store.skill.findMany({
    select: { id: true, name: true, aliases: true },
  });

  const target = allSkills.find((s) => s.id === skillId);
  if (!target) {
    throw new AdminNotFoundError("Skill not found.");
  }

  const normalized = trimmed.toLowerCase();
  for (const skill of allSkills) {
    if (skill.name.toLowerCase() === normalized) {
      throw new AdminConflictError(
        `Alias "${trimmed}" collides with existing skill "${skill.name}".`
      );
    }
    for (const existingAlias of skill.aliases ?? []) {
      if (existingAlias.toLowerCase() === normalized) {
        throw new AdminConflictError(
          `Alias "${trimmed}" is already assigned to skill "${skill.name}".`
        );
      }
    }
  }

  const nextAliases = [...(target.aliases ?? []), trimmed];
  const updated = await store.skill.update({
    where: { id: skillId },
    data: { aliases: nextAliases },
  });
  invalidateSkillsCatalogCache();
  return updated;
}

export async function removeSkillAlias(
  store: AdminCurriculumStore,
  skillId: string,
  alias: string
) {
  const trimmed = alias.trim();
  if (!trimmed) {
    throw new AdminValidationError("Alias cannot be empty.");
  }

  const target = await store.skill.findUnique({
    where: { id: skillId },
    select: { id: true, aliases: true },
  });
  if (!target) {
    throw new AdminNotFoundError("Skill not found.");
  }

  const normalized = trimmed.toLowerCase();
  const currentAliases: string[] = target.aliases ?? [];
  const nextAliases = currentAliases.filter(
    (a) => a.toLowerCase() !== normalized
  );

  if (nextAliases.length === currentAliases.length) {
    throw new AdminNotFoundError(`Alias "${trimmed}" not found on skill.`);
  }

  const updated = await store.skill.update({
    where: { id: skillId },
    data: { aliases: nextAliases },
  });
  invalidateSkillsCatalogCache();
  return updated;
}

export async function createTopic(
  store: AdminCurriculumStore,
  input: CreateTopicInput
) {
  const skill = await store.skill.findUnique({
    where: { id: input.skillId },
    select: { id: true },
  });
  if (!skill) {
    throw new AdminNotFoundError("Skill not found.");
  }

  try {
    const created = await store.topic.create({
      data: {
        skillId: input.skillId,
        level: input.level,
        name: input.name.trim(),
        approved: input.approved ?? true,
      },
    });
    invalidateSkillsCatalogCache();
    return created;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AdminConflictError(
        `Topic "${input.name.trim()}" already exists for this skill and level.`
      );
    }
    throw err;
  }
}

interface CurriculumResourceSyncStore {
  resource?: {
    updateMany?: (args: {
      where: { topicId: string };
      data: { level: NonNullable<UpdateTopicInput["level"]> };
    }) => Promise<unknown>;
  };
}

export async function updateTopic(
  store: AdminCurriculumStore,
  topicId: string,
  input: UpdateTopicInput
) {
  const existing = await store.topic.findUnique({
    where: { id: topicId },
    select: { id: true, level: true },
  });
  if (!existing) {
    throw new AdminNotFoundError("Topic not found.");
  }

  try {
    const updated = await store.topic.update({
      where: { id: topicId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.level !== undefined ? { level: input.level } : {}),
        ...(input.approved !== undefined ? { approved: input.approved } : {}),
      },
    });
    const resourceStore = (
      store as AdminCurriculumStore & CurriculumResourceSyncStore
    ).resource;
    if (
      input.level !== undefined &&
      input.level !== existing.level &&
      resourceStore?.updateMany
    ) {
      await resourceStore.updateMany({
        where: { topicId },
        data: { level: input.level },
      });
    }
    invalidateSkillsCatalogCache();
    return updated;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AdminConflictError(
        `Topic "${input.name?.trim()}" already exists for this skill and level.`
      );
    }
    throw err;
  }
}
