import { SKILL_LEVEL_LABELS, type SkillLevel } from "@/lib/assessment.api";
import type { DashboardSkillMasteryDto } from "@/lib/dashboard.api";
import { cn } from "@/lib/utils";

interface SkillMasteryMatrixProps {
  items: DashboardSkillMasteryDto[];
}

const LEVEL_SEGMENTS: Array<{ level: SkillLevel; label: string; rank: number }> = [
  { level: "BEGINNER", label: "Beg", rank: 1 },
  { level: "INTERMEDIATE", label: "Int", rank: 2 },
  { level: "ADVANCED", label: "Adv", rank: 3 },
];

function getLevelRank(level: SkillLevel | null): number {
  if (level === "BEGINNER") return 1;
  if (level === "INTERMEDIATE") return 2;
  if (level === "ADVANCED") return 3;
  return 0;
}

export function SkillMasteryMatrix({ items }: SkillMasteryMatrixProps) {
  return (
    <section className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 space-y-4 flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold tracking-tight text-white">
            Skill Mastery Matrix
          </h2>
          <p className="text-xs text-slate-400">
            Highest verified level cleared per assessed skill.
          </p>
        </div>
        <span className="rounded-md border border-[#23232B] bg-[#131317] px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-300">
          {items.length} skills
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center rounded-lg border border-[#23232B] bg-[#131317]/50 px-4 py-8 text-center text-xs text-slate-400">
          Complete a full diagnostic assessment to record skill mastery tiers.
        </div>
      ) : (
        <div className="divide-y divide-[#16161B] border-t border-[#16161B]">
          {items.map((item) => {
            const clearedRank = getLevelRank(item.highestLevelCleared);
            return (
              <div
                key={item.skillId}
                className="py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {item.skillName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {item.category} —{" "}
                    {item.highestLevelCleared
                      ? `${SKILL_LEVEL_LABELS[item.highestLevelCleared]} cleared`
                      : "Not yet cleared"}
                  </div>
                </div>

                {/* Beg / Int / Adv segmented track */}
                <div className="flex items-center gap-1.5 sm:w-44 shrink-0">
                  {LEVEL_SEGMENTS.map((seg) => {
                    const filled = clearedRank >= seg.rank;
                    return (
                      <div key={seg.level} className="flex-1 space-y-1">
                        <div
                          className={cn(
                            "h-1.5 w-full rounded-full transition-colors",
                            filled ? "bg-[#FACC15]" : "bg-[#1D1D24]"
                          )}
                        />
                        <div className="text-[10px] font-mono tabular-nums text-center text-slate-400">
                          {seg.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
