import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { SKILL_LEVEL_LABELS } from "@/lib/assessment.api";
import type { DashboardActiveGapDto } from "@/lib/dashboard.api";
import { GapStatusDot } from "@/components/gaps/GapRemediationPane";
import { cn } from "@/lib/utils";

interface ActiveGapsTrayProps {
  gaps: DashboardActiveGapDto[];
}

export function ActiveGapsTray({ gaps }: ActiveGapsTrayProps) {
  const [selectedSkill, setSelectedSkill] = useState<string>("ALL");

  const skillTabs = useMemo(() => {
    const names = Array.from(new Set(gaps.map((g) => g.skillName)));
    return names.slice(0, 4);
  }, [gaps]);

  useEffect(() => {
    if (selectedSkill !== "ALL" && !skillTabs.includes(selectedSkill)) {
      setSelectedSkill("ALL");
    }
  }, [selectedSkill, skillTabs]);

  const filteredGaps = useMemo(() => {
    if (selectedSkill === "ALL") return gaps;
    return gaps.filter((g) => g.skillName === selectedSkill);
  }, [gaps, selectedSkill]);

  const visibleGaps = filteredGaps.slice(0, 4);

  return (
    <aside className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold tracking-tight text-white">
            Active Competency Gaps
          </h2>
          <p className="text-xs text-slate-400">
            Topics needing study or mini-retest clearance.
          </p>
        </div>
        <Link
          to="/gaps"
          className="text-xs font-semibold text-[#FACC15] hover:underline shrink-0"
        >
          View all
        </Link>
      </div>

      {skillTabs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSkill("ALL")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors border",
              selectedSkill === "ALL"
                ? "border-[#FACC15] bg-[#FACC15]/10 text-[#FACC15]"
                : "border-[#23232B] bg-[#131317] text-slate-400 hover:text-slate-200"
            )}
          >
            All
          </button>
          {skillTabs.map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => setSelectedSkill(skill)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors border",
                selectedSkill === skill
                  ? "border-[#FACC15] bg-[#FACC15]/10 text-[#FACC15]"
                  : "border-[#23232B] bg-[#131317] text-slate-400 hover:text-slate-200"
              )}
            >
              {skill}
            </button>
          ))}
        </div>
      )}

      {visibleGaps.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center rounded-lg border border-[#23232B] bg-[#131317]/50 py-8 px-4 text-center space-y-2">
          <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
          <p className="text-xs text-slate-400">
            All isolated competency gaps are cleared.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleGaps.map((gap) => {
            const gapUrl = `/gaps?gapId=${encodeURIComponent(gap.id)}`;

            return (
              <div
                key={gap.id}
                className="rounded-lg border border-[#23232B] bg-[#131317] p-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {gap.topicName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{gap.skillName}</span>
                    <span>{SKILL_LEVEL_LABELS[gap.level]}</span>
                    <GapStatusDot status={gap.status} className="text-slate-300" />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {gap.status === "LEARNING" ? (
                    <Link
                      to={gapUrl}
                      className="rounded-md bg-[#FACC15] px-2.5 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
                    >
                      Mini-Retest
                    </Link>
                  ) : (
                    <Link
                      to={gapUrl}
                      className="rounded-md border border-[#1D1D24] bg-[#0C0C0F] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500"
                    >
                      Study
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
