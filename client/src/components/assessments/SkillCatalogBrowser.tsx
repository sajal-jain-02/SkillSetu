import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  ALL_IN_ONE_MAX_SKILLS,
  type AssessmentMode,
  type SkillCatalogItemDto,
  type SkillLevel,
} from "@/lib/assessment.api";

interface SkillCatalogBrowserProps {
  skills: SkillCatalogItemDto[];
  selectedSkillIds: string[];
  mode: AssessmentMode;
  maxReached: boolean;
  searchQuery: string;
  catalogError?: string | null;
  onSearchChange: (query: string) => void;
  onToggleSkill: (skill: SkillCatalogItemDto) => void;
}

const LEVELS: Array<{ key: SkillLevel; short: string }> = [
  { key: "BEGINNER", short: "Beg" },
  { key: "INTERMEDIATE", short: "Int" },
  { key: "ADVANCED", short: "Adv" },
];

export function SkillCatalogBrowser({
  skills,
  selectedSkillIds,
  mode,
  maxReached,
  searchQuery,
  catalogError,
  onSearchChange,
  onToggleSkill,
}: SkillCatalogBrowserProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const categories = useMemo(
    () => Array.from(new Set(skills.map((s) => s.category))),
    [skills]
  );

  const selectedSet = useMemo(
    () => new Set(selectedSkillIds),
    [selectedSkillIds]
  );

  const groupedSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = skills.filter((skill) => {
      if (selectedCategory !== "ALL" && skill.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        skill.name.toLowerCase().includes(q) ||
        skill.category.toLowerCase().includes(q) ||
        skill.aliases.some((alias) => alias.toLowerCase().includes(q))
      );
    });

    const map = new Map<string, SkillCatalogItemDto[]>();
    for (const skill of filtered) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return Array.from(map.entries());
  }, [skills, searchQuery, selectedCategory]);

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm p-5 space-y-4 h-full">
      <div className="space-y-1">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Skill Catalog
        </h2>
        <p className="text-xs text-muted-foreground">
          Select{" "}
          {mode === "SINGLE"
            ? "1 skill"
            : `up to ${ALL_IN_ONE_MAX_SKILLS} skills`}{" "}
          to build a randomized diagnostic assessment.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search skills"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search skills or categories"
          className="pl-9"
        />
      </div>

      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              selectedCategory === "ALL"
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
            )}
          >
            All ({skills.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                selectedCategory === cat
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {groupedSkills.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {catalogError
            ? catalogError
            : skills.length === 0
              ? "No skills are available in the catalog yet. If the catalog failed to load, please refresh and try again."
              : searchQuery.trim().length > 0
                ? `No skills match \u201c${searchQuery.trim()}\u201d.`
                : `No skills found in \u201c${selectedCategory}\u201d.`}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedSkills.map(([category, items]) => (
            <div key={category} className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-muted-foreground">
                  {category}
                </h3>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {items.map((skill) => {
                  const isSelected = selectedSet.has(skill.id);
                  const isDisabled =
                    !isSelected && mode === "ALL_IN_ONE" && maxReached;
                  const topicCountsByLevel = new Map<SkillLevel, number>();
                  for (const t of skill.topics) {
                    topicCountsByLevel.set(
                      t.level,
                      (topicCountsByLevel.get(t.level) ?? 0) + 1
                    );
                  }

                  return (
                    <label
                      key={skill.id}
                      className={cn(
                        "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer",
                        isSelected
                          ? "border-primary/60 bg-primary/5"
                          : "border-border bg-background/40 hover:border-foreground/25",
                        isDisabled && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Checkbox
                        checked={isSelected}
                        disabled={isDisabled}
                        onCheckedChange={() => onToggleSkill(skill)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-foreground truncate">
                            {skill.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {skill.topics.length} topics
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground">
                          {LEVELS.map((lvl) => {
                            const count = topicCountsByLevel.get(lvl.key) ?? 0;
                            return (
                              <span
                                key={lvl.key}
                                className="inline-flex items-center gap-1"
                              >
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 rounded-full",
                                    count > 0
                                      ? "bg-emerald-500"
                                      : "bg-muted-foreground/30"
                                  )}
                                />
                                {lvl.short}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
