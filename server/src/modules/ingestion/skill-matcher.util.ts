import type { SkillLevel } from "@prisma/client";
import { SYSTEM_CONFIG } from "../../../config/constants";
import type { MatchedSkillItemDto } from "./ingestion.types";

export interface CatalogSkillRecord {
  id: string;
  name: string;
  category: string;
  aliases: string[];
}

export interface ExtractedSkillCandidate {
  name: string;
  suggestedLevel?: SkillLevel;
}

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9+#.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsWholeToken(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

/**
 * Matches AI-extracted skill names against PostgreSQL `Skill.name` and `Skill.aliases`
 * (`ROLE-02`, `ROLE-03`), capped at `SYSTEM_CONFIG.MAX_EXTRACTED_SKILLS` (8).
 * Returns matched quiz-bank skills plus unmatched keywords for separate prep.
 */
export function matchExtractedSkills(
  candidates: ExtractedSkillCandidate[],
  catalogSkills: CatalogSkillRecord[],
  options: {
    defaultLevel?: SkillLevel;
    labelAsAiSuggestion?: boolean;
  } = {}
): {
  matchedSkills: MatchedSkillItemDto[];
  unmatchedKeywords: string[];
} {
  const aliasToSkill = new Map<string, CatalogSkillRecord>();
  for (const skill of catalogSkills) {
    aliasToSkill.set(normalizeToken(skill.name), skill);
    for (const alias of skill.aliases) {
      const norm = normalizeToken(alias);
      if (norm) aliasToSkill.set(norm, skill);
    }
  }

  const sortedAliasEntries = Array.from(aliasToSkill.entries()).sort(
    ([a], [b]) => b.length - a.length
  );

  const matchedMap = new Map<string, MatchedSkillItemDto>();
  const unmatchedSet = new Set<string>();

  for (const candidate of candidates) {
    const norm = normalizeToken(candidate.name);
    if (!norm) continue;

    let found = aliasToSkill.get(norm);
    if (!found) {
      for (const [aliasKey, skill] of sortedAliasEntries) {
        if (
          containsWholeToken(norm, aliasKey) ||
          containsWholeToken(aliasKey, norm)
        ) {
          found = skill;
          break;
        }
      }
    }

    if (found) {
      if (
        !matchedMap.has(found.id) &&
        matchedMap.size < SYSTEM_CONFIG.MAX_EXTRACTED_SKILLS
      ) {
        matchedMap.set(found.id, {
          skillId: found.id,
          skillName: found.name,
          category: found.category,
          suggestedLevel:
            options.defaultLevel ?? candidate.suggestedLevel ?? "INTERMEDIATE",
          ...(options.labelAsAiSuggestion ? { label: "AI suggestion" } : {}),
        });
      }
    } else if (unmatchedSet.size < SYSTEM_CONFIG.MAX_EXTRACTED_SKILLS) {
      unmatchedSet.add(candidate.name.trim());
    }
  }

  return {
    matchedSkills: Array.from(matchedMap.values()),
    unmatchedKeywords: Array.from(unmatchedSet),
  };
}
