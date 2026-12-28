import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  LogOut,
  Loader2,
  Send,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { Meteors } from "@/components/ui/meteors";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  SKILL_LEVEL_LABELS,
  abandonAssessment,
  fetchActiveAssessment,
  fetchAssessmentResult,
  formatDurationSeconds,
  saveDraftAnswer,
  submitAssessment,
  type ActiveAssessmentDto,
} from "@/lib/assessment.api";
import { ReportQuestionModal } from "@/components/assessments/ReportQuestionModal";

export function AssessmentExamPage() {
  const { id } = useParams<{ id: string }>();
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const token = session?.access_token;

  const [loading, setLoading] = useState(true);
  const [assessment, setAssessment] = useState<ActiveAssessmentDto | null>(null);
  const [otherActiveId, setOtherActiveId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hydrateError, setHydrateError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [reportTarget, setReportTarget] = useState<{
    questionId: string;
    text: string;
  } | null>(null);
  const [reportedQuestionIds, setReportedQuestionIds] = useState<
    Record<string, boolean>
  >({});

  const tokenRef = useRef<string | undefined>(token);
  tokenRef.current = token;
  const hydratedKeyRef = useRef<string | null>(null);
  const pendingSaveRef = useRef<Promise<unknown> | null>(null);
  const failedSavesRef = useRef<Map<string, number>>(new Map());
  const latestChoiceRef = useRef<Map<string, number>>(new Map());
  const errorSourceRef = useRef<"draft" | "submit" | "abandon" | null>(null);
  const abandonedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const hydrationKey = token && id ? `${user?.id ?? ""}:${id}` : null;

  useEffect(() => {
    const activeToken = tokenRef.current;
    if (!activeToken || !id || !hydrationKey) return;
    if (hydratedKeyRef.current === hydrationKey) return;

    let active = true;
    let completed = false;
    hydratedKeyRef.current = hydrationKey;
    abandonedRef.current = false;
    failedSavesRef.current.clear();
    latestChoiceRef.current.clear();
    errorSourceRef.current = null;
    setConfirmAbandon(false);

    async function hydrate(accessToken: string, assessmentId: string) {
      setLoading(true);
      setErrorMessage(null);
      setHydrateError(null);
      setOtherActiveId(null);

      try {
        const activeAttempt = await fetchActiveAssessment(accessToken);
        if (!active) return;

        if (activeAttempt && activeAttempt.id === assessmentId) {
          setAssessment(activeAttempt);

          const initialAnswers: Record<string, number | null> = {};
          for (const q of activeAttempt.questions) {
            initialAnswers[q.questionId] = q.chosenIndex;
          }
          setAnswers(initialAnswers);

          const firstUnanswered = activeAttempt.questions.findIndex(
            (q) => q.chosenIndex === null
          );
          setCurrentIndex(firstUnanswered >= 0 ? firstUnanswered : 0);

          const startedMs = Date.parse(activeAttempt.startedAt);
          if (!Number.isNaN(startedMs)) {
            setElapsedSeconds(
              Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
            );
          }
          completed = true;
          return;
        }

        if (activeAttempt && activeAttempt.id !== assessmentId) {
          setOtherActiveId(activeAttempt.id);
          setAssessment(null);
          completed = true;
          return;
        }

        try {
          const completedResult = await fetchAssessmentResult(
            accessToken,
            assessmentId
          );
          if (!active) return;
          completed = true;
          navigate(`/assessments/${assessmentId}/result`, {
            replace: true,
            state: { result: completedResult },
          });
        } catch {
          if (!active) return;
          setAssessment(null);
          completed = true;
        }
      } catch (err) {
        if (!active) return;
        completed = true;
        const message =
          err instanceof Error ? err.message : "Failed to load assessment.";
        setHydrateError(message);
        setErrorMessage(message);
      } finally {
        if (active) setLoading(false);
      }
    }

    void hydrate(activeToken, id);
    return () => {
      active = false;
      if (!completed && hydratedKeyRef.current === hydrationKey) {
        hydratedKeyRef.current = null;
      }
    };
  }, [hydrationKey, id, navigate, retryTick]);

  useEffect(() => {
    if (assessment?.status !== "IN_PROGRESS" || submitting || abandoning) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [assessment?.status, submitting, abandoning]);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!assessment || abandoning || submitting) return;

    const startedMs = Date.parse(assessment.startedAt);
    if (Number.isNaN(startedMs)) return;

    const tick = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
      );
    };
    tick();
    timerRef.current = window.setInterval(tick, 1000);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [assessment, abandoning, submitting]);

  const skillNameById = useMemo(() => {
    const map = new Map<string, string>();
    if (!assessment) return map;
    for (const s of assessment.skills) {
      map.set(s.skillId, s.skillName);
    }
    return map;
  }, [assessment]);

  if (loading) {
    return (
      <FullScreenLoader
        open
        title="Loading assessment"
        subtitle="Restoring your locked questions and timer..."
      />
    );
  }

  if (otherActiveId) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-xl w-full rounded-2xl border border-border bg-card/80 p-6 space-y-4">
          <h1 className="text-lg font-semibold text-foreground">
            Another Assessment Is Active
          </h1>
          <p className="text-sm text-muted-foreground">
            You already have an active randomized assessment in progress. Resume
            it or abandon it before starting a new one.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to={`/assessments/${otherActiveId}`}>
                Resume Active Assessment
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/assessments">Back to Assessments</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  function handleRetryHydrate() {
    hydratedKeyRef.current = null;
    setHydrateError(null);
    setErrorMessage(null);
    setRetryTick((n) => n + 1);
  }

  if (!assessment || assessment.questions.length === 0) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-xl w-full rounded-2xl border border-border bg-card/80 p-6 space-y-4">
          <h1 className="text-lg font-semibold text-foreground">
            {hydrateError
              ? "Unable to Load Assessment"
              : "Assessment Not Available"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {hydrateError ??
              errorMessage ??
              "This assessment could not be found or was abandoned."}
          </p>
          <div className="flex flex-wrap gap-3">
            {hydrateError && (
              <Button type="button" onClick={handleRetryHydrate}>
                Retry
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/assessments">Back to Assessments</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const totalQuestions = assessment.questions.length;
  const safeIndex = Math.min(currentIndex, totalQuestions - 1);
  const currentQuestion = assessment.questions[safeIndex];
  const selectedChoice = answers[currentQuestion.questionId] ?? null;
  const currentSkillName =
    skillNameById.get(currentQuestion.skillId) ?? "Skill";
  const answeredCount = assessment.questions.filter(
    (q) => answers[q.questionId] !== null && answers[q.questionId] !== undefined
  ).length;
  const isLastQuestion = safeIndex === totalQuestions - 1;

  function handleSelectOption(optionIndex: number) {
    const currentToken = tokenRef.current;
    if (!currentToken || !assessment || submitting || abandoning) return;
    const qId = currentQuestion.questionId;
    const assessmentId = assessment.id;

    if (errorSourceRef.current === "draft") {
      errorSourceRef.current = null;
      setErrorMessage(null);
    }
    setAnswers((prev) => ({ ...prev, [qId]: optionIndex }));
    latestChoiceRef.current.set(qId, optionIndex);
    failedSavesRef.current.delete(qId);

    const previousSave = pendingSaveRef.current ?? Promise.resolve();
    const nextSave = previousSave
      .catch(() => undefined)
      .then(async () => {
        const activeToken = tokenRef.current;
        if (!activeToken || abandonedRef.current) return;
        await saveDraftAnswer(activeToken, assessmentId, qId, optionIndex);
        if (latestChoiceRef.current.get(qId) === optionIndex) {
          failedSavesRef.current.delete(qId);
        }
        if (errorSourceRef.current === "draft") {
          errorSourceRef.current = null;
          setErrorMessage(null);
        }
      })
      .catch((err) => {
        if (abandonedRef.current) return;
        if (latestChoiceRef.current.get(qId) === optionIndex) {
          failedSavesRef.current.set(qId, optionIndex);
        }
        errorSourceRef.current = "draft";
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to save answer draft."
        );
      });

    pendingSaveRef.current = nextSave;
  }

  async function handleAbandon() {
    const activeToken = tokenRef.current;
    if (!activeToken || !assessment || abandoning || submitting) return;
    abandonedRef.current = true;
    // Stop timer immediately
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setAbandoning(true);
    errorSourceRef.current = null;
    setErrorMessage(null);

    try {
      if (pendingSaveRef.current) {
        await pendingSaveRef.current.catch(() => undefined);
      }
      const latestToken = tokenRef.current ?? activeToken;
      await abandonAssessment(latestToken, assessment.id);
      setAssessment(null);
      navigate("/assessments", { replace: true });
    } catch (err) {
      abandonedRef.current = false;
      errorSourceRef.current = "abandon";
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to abandon assessment."
      );
      setAbandoning(false);
      setConfirmAbandon(false);
    }
  }

  async function handleSubmit() {
    const activeToken = tokenRef.current;
    if (!activeToken || !assessment || submitting || abandoning) return;
    setSubmitting(true);
    errorSourceRef.current = null;
    setErrorMessage(null);

    try {
      if (pendingSaveRef.current) {
        await pendingSaveRef.current;
      }

      const latestToken = tokenRef.current ?? activeToken;
      if (failedSavesRef.current.size > 0) {
        for (const [qId, choice] of Array.from(
          failedSavesRef.current.entries()
        )) {
          await saveDraftAnswer(latestToken, assessment.id, qId, choice);
          failedSavesRef.current.delete(qId);
        }
      }

      const result = await submitAssessment(latestToken, assessment.id);
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      navigate(`/assessments/${assessment.id}/result`, {
        replace: true,
        state: { result },
      });
    } catch (err) {
      errorSourceRef.current = "submit";
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to save or submit assessment."
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground px-4 sm:px-6 py-8 flex flex-col">
      <FullScreenLoader
        open={submitting}
        title="Submitting diagnostic"
        subtitle="Grading your answers and checking for skill gaps..."
      />
      <Meteors number={16} className="z-0 opacity-70" />
      <div className="relative z-10 w-full max-w-3xl mx-auto flex-1 flex flex-col justify-center space-y-6">
        {/* Focused Exam Top Bar (No Navbar, No Topic Name) */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="font-semibold tracking-tight text-foreground">
              {currentSkillName}
            </span>
            <span className="inline-flex items-center rounded-md border border-border bg-card/70 px-2.5 py-0.5 text-xs font-medium text-foreground">
              {SKILL_LEVEL_LABELS[currentQuestion.level]}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              Question{" "}
              <strong className="text-foreground">{safeIndex + 1}</strong> of{" "}
              {totalQuestions}
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/70 px-2.5 py-1 text-xs font-mono text-foreground">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              {formatDurationSeconds(elapsedSeconds)}
            </span>

            {confirmAbandon ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={abandoning || submitting}
                  onClick={() => void handleAbandon()}
                  className="h-8 text-xs"
                >
                  {abandoning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" />
                  )}
                  Confirm Abandon
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={abandoning || submitting}
                  onClick={() => setConfirmAbandon(false)}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={abandoning || submitting}
                onClick={() => setConfirmAbandon(true)}
                className="h-8 text-xs text-muted-foreground hover:text-rose-500 hover:border-rose-500/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                Abandon
              </Button>
            )}
          </div>
        </header>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <Progress value={((safeIndex + 1) / totalQuestions) * 100} />
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {answeredCount} of {totalQuestions} answered
            </span>
            <span>Randomized diagnostic</span>
          </div>
        </div>

        {/* Elevated Question Card */}
        <section className="rounded-2xl border border-border bg-card/85 shadow-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-lg sm:text-xl font-medium leading-relaxed text-foreground">
              {currentQuestion.text}
            </h1>
            {reportedQuestionIds[currentQuestion.questionId] ? (
              <span className="inline-flex items-center gap-1.5 shrink-0 rounded-md border border-border bg-zinc-900/60 px-2.5 py-1 text-xs text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Reported
              </span>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={submitting || abandoning}
                onClick={() =>
                  setReportTarget({
                    questionId: currentQuestion.questionId,
                    text: currentQuestion.text,
                  })
                }
                className="shrink-0 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Flag className="h-3.5 w-3.5" />
                Report Question
              </Button>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label={`Question ${safeIndex + 1} options`}
            className="space-y-3"
          >
            {currentQuestion.options.map((optionText, optionIndex) => {
              const isSelected = selectedChoice === optionIndex;
              return (
                <button
                  key={optionIndex}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitting || abandoning}
                  onClick={() => handleSelectOption(optionIndex)}
                  className={cn(
                    "group w-full rounded-xl border p-4 text-left transition-[border-color,background-color,color] duration-150 flex items-center justify-between gap-4",
                    isSelected
                      ? "border-emerald-500/60 bg-emerald-500/10 text-foreground shadow-sm"
                      : "border-border bg-background/50 text-foreground hover:border-foreground/30 hover:bg-background/80"
                  )}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={cn(
                        "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold transition-colors",
                        isSelected
                          ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                          : "border-border bg-card text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      {String.fromCharCode(65 + optionIndex)}
                    </span>
                    <span className="text-sm leading-relaxed">{optionText}</span>
                  </div>

                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-[opacity,transform,background-color,border-color] duration-150",
                      isSelected
                        ? "border-emerald-500 bg-emerald-500 text-zinc-950 scale-100 opacity-100"
                        : "border-border/70 bg-transparent opacity-25 group-hover:opacity-50"
                    )}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  </span>
                </button>
              );
            })}
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Previous / Next / Direct Submit */}
          <div className="pt-4 flex items-center justify-between gap-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              disabled={safeIndex === 0 || submitting || abandoning}
              onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>

            {isLastQuestion ? (
              <Button
                type="button"
                disabled={submitting || abandoning}
                onClick={() => void handleSubmit()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Submit Assessment
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={submitting || abandoning}
                onClick={() =>
                  setCurrentIndex((idx) =>
                    Math.min(totalQuestions - 1, idx + 1)
                  )
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </section>
      </div>

      {reportTarget && (
        <ReportQuestionModal
          open={Boolean(reportTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setReportTarget(null);
          }}
          assessmentId={assessment.id}
          questionId={reportTarget.questionId}
          questionText={reportTarget.text}
          onReported={(qId) =>
            setReportedQuestionIds((prev) => ({ ...prev, [qId]: true }))
          }
        />
      )}
    </div>
  );
}
