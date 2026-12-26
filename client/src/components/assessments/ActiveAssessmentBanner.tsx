import { Loader2, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SKILL_LEVEL_LABELS,
  type ActiveAssessmentDto,
} from "@/lib/assessment.api";

interface ActiveAssessmentBannerProps {
  assessment: ActiveAssessmentDto;
  abandoning: boolean;
  onResume: (assessmentId: string) => void;
  onAbandon: (assessmentId: string) => void;
}

export function ActiveAssessmentBanner({
  assessment,
  abandoning,
  onResume,
  onAbandon,
}: ActiveAssessmentBannerProps) {
  const answeredCount = assessment.questions.filter(
    (q) => q.chosenIndex !== null
  ).length;
  const totalCount = assessment.questions.length;
  const skillSummary = assessment.skills
    .map((s) => `${s.skillName} (${SKILL_LEVEL_LABELS[s.level]})`)
    .join(", ");

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-300">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          <span>Active Randomized Assessment In Progress</span>
        </div>
        <p className="text-sm font-medium text-foreground">{skillSummary}</p>
        <p className="text-xs text-muted-foreground">
          {assessment.mode === "ALL_IN_ONE" ? "All-in-One" : "Single Skill"},{" "}
          {answeredCount} of {totalCount} answered
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <Button
          type="button"
          size="sm"
          onClick={() => onResume(assessment.id)}
          disabled={abandoning}
        >
          <Play className="h-3.5 w-3.5" />
          Resume Active Assessment
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onAbandon(assessment.id)}
          disabled={abandoning}
        >
          {abandoning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Abandoning...
            </>
          ) : (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              Abandon &amp; Start New
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
