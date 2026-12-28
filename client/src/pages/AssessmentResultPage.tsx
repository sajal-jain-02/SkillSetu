import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, RotateCcw, AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { Meteors } from "@/components/ui/meteors";
import { cn } from "@/lib/utils";
import {
  SKILL_LEVEL_LABELS,
  fetchAssessmentResult,
  type AssessmentResultDto,
} from "@/lib/assessment.api";
import { fetchGaps, type GapListItemDto } from "@/lib/gap.api";
import { AssessmentScoreSummary } from "@/components/assessments/AssessmentScoreSummary";
import { QuestionReviewAccordion } from "@/components/assessments/QuestionReviewAccordion";
import { GapRemediationWorkspace } from "@/components/gaps/GapRemediationWorkspace";

interface ResultLocationState {
  result?: AssessmentResultDto;
}

export function AssessmentResultPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { session } = useAuth();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasToken = Boolean(token);
  const scrollTimeoutRef = useRef<number | null>(null);

  const initialState = (location.state as ResultLocationState | null)?.result;

  const [loading, setLoading] = useState(!initialState);
  const [result, setResult] = useState<AssessmentResultDto | null>(
    initialState ?? null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [flaggedGapItems, setFlaggedGapItems] = useState<GapListItemDto[]>([]);
  const [openQuestionIds, setOpenQuestionIds] = useState<string[]>(() =>
    initialState
      ? initialState.questions
          .filter((q) => !q.isCorrect)
          .map((q) => q.questionId)
      : []
  );

  useEffect(() => {
    const activeToken = tokenRef.current;
    if (!activeToken || !id) return;
    if (result && result.id === id) return;

    let active = true;
    async function load(accessToken: string, assessmentId: string) {
      setLoading(true);
      setErrorMessage(null);
      try {
        const fetched = await fetchAssessmentResult(accessToken, assessmentId);
        if (!active) return;
        setResult(fetched);
        setOpenQuestionIds(
          fetched.questions
            .filter((q) => !q.isCorrect)
            .map((q) => q.questionId)
        );
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load results."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load(activeToken, id);
    return () => {
      active = false;
    };
  }, [hasToken, id, result]);

  useEffect(() => {
    const activeToken = tokenRef.current;
    if (
      !activeToken ||
      !result ||
      result.type !== "FULL" ||
      result.flaggedGaps.length === 0
    ) {
      setFlaggedGapItems([]);
      setGapsError(null);
      return;
    }

    let active = true;
    setGapsError(null);
    const flaggedIds = new Set(result.flaggedGaps.map((g) => g.id));

    fetchGaps(activeToken)
      .then((allGaps) => {
        if (!active) return;
        setFlaggedGapItems(allGaps.filter((g) => flaggedIds.has(g.id)));
      })
      .catch((err) => {
        if (active) {
          setFlaggedGapItems([]);
          setGapsError(
            err instanceof Error
              ? err.message
              : "Failed to load gap remediation details."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [hasToken, result]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = null;
      }
    };
  }, []);

  function handleSelectQuestion(questionId: string) {
    setActiveQuestionId(questionId);
    setOpenQuestionIds((prev) =>
      prev.includes(questionId) ? prev : [...prev, questionId]
    );
    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = window.setTimeout(() => {
      scrollTimeoutRef.current = null;
      document
        .getElementById(`question-review-${questionId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  if (loading) {
    return (
      <FullScreenLoader
        open
        title="Loading diagnostic result"
        subtitle="Restoring your score summary and question explanations..."
      />
    );
  }

  if (!result) {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-border bg-card/70 p-6 space-y-4">
        <h1 className="text-lg font-semibold text-foreground">
          Result Not Available
        </h1>
        <p className="text-sm text-muted-foreground">
          {errorMessage ?? "This assessment result could not be loaded."}
        </p>
        <Button asChild variant="outline">
          <Link to="/assessments">Back to Assessments</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="relative max-w-5xl mx-auto space-y-8">
      <Meteors number={16} className="-z-10 opacity-70" />
      {/* Header & Skill Summary */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Diagnostic Result
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {result.skills.map((s) => (
              <span
                key={s.skillId}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-2.5 py-1 text-foreground"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    s.passed ? "bg-emerald-500" : "bg-rose-500"
                  )}
                />
                <span>{s.skillName}</span>
                <span className="text-muted-foreground">
                  ({SKILL_LEVEL_LABELS[s.level]}, {s.correctCount}/
                  {s.totalQuestions}, {Math.round(s.scorePct)}%)
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/assessments">
              <RotateCcw className="h-3.5 w-3.5" />
              New Assessment
            </Link>
          </Button>
        </div>
      </header>

      {/* Centered Horizontal Summary on Open Background: Semicircle Gauge (Left) + 1..N Grid (Right) */}
      <AssessmentScoreSummary
        scorePct={result.scorePct}
        passed={result.passed}
        correctCount={result.correctCount}
        totalQuestions={result.totalQuestions}
        durationSeconds={result.durationSeconds}
        questions={result.questions}
        activeQuestionId={activeQuestionId}
        onSelectQuestion={handleSelectQuestion}
      />

      {/* Scrollable Question Review & Explanations */}
      <QuestionReviewAccordion
        assessmentId={result.id}
        questions={result.questions}
        openQuestionIds={openQuestionIds}
        onOpenChange={setOpenQuestionIds}
      />

      {/* Post-Mini-Retest Status Banner (§B1, GAP-03) */}
      {result.type === "MINI_RETEST" && (
        <section
          className={cn(
            "rounded-xl border p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
            result.passed
              ? "border-emerald-500/35 bg-emerald-500/10"
              : "border-amber-500/35 bg-amber-500/10"
          )}
        >
          <div className="flex items-start gap-3">
            {result.passed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                {result.passed
                  ? "Competency Gap Cleared"
                  : "Mini-Retest Not Passed — Gap Reset for Review"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {result.passed
                  ? `You scored ${Math.round(result.scorePct)}% (>= 75%). This topic is now marked CLEARED.`
                  : `You scored ${Math.round(result.scorePct)}% (< 75%). Review the study notes again and re-confirm study to unlock your next 5-question mini-retest.`}
              </p>
            </div>
          </div>

          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to="/gaps">View Competency Gaps</Link>
          </Button>
        </section>
      )}

      {/* Screen 5 Bottom Container: Flagged Gap Remediation (FULL assessments only) */}
      {result.type === "FULL" &&
        (gapsError || flaggedGapItems.length > 0) && (
          <section className="space-y-4 pt-2 border-t border-border">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Competency Gap Resolution
              </h2>
              <p className="text-xs text-muted-foreground">
                Topics missed in this diagnostic are isolated below. Review
                notes and confirm study to unlock each 5-question mini-retest.
              </p>
            </div>

            {gapsError ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
                {gapsError} You can still review these topics in{" "}
                <Link to="/gaps" className="underline font-medium">
                  Competency Gaps
                </Link>
                .
              </div>
            ) : (
              <GapRemediationWorkspace
                gaps={flaggedGapItems}
                mode="embedded"
                onGapUpdated={(updated) =>
                  setFlaggedGapItems((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  )
                }
              />
            )}
          </section>
        )}
    </div>
  );
}
