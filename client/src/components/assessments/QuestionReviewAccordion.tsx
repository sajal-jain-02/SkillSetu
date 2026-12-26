import { useState } from "react";
import { CheckCircle2, Flag, XCircle } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ReportQuestionModal } from "@/components/assessments/ReportQuestionModal";
import { cn } from "@/lib/utils";
import type { QuestionReviewDto } from "@/lib/assessment.api";

interface QuestionReviewAccordionProps {
  assessmentId: string;
  questions: QuestionReviewDto[];
  openQuestionIds: string[];
  onOpenChange: (ids: string[]) => void;
}

export function QuestionReviewAccordion({
  assessmentId,
  questions,
  openQuestionIds,
  onOpenChange,
}: QuestionReviewAccordionProps) {
  const [reportTarget, setReportTarget] = useState<{
    questionId: string;
    text: string;
  } | null>(null);
  const [reportedQuestionIds, setReportedQuestionIds] = useState<
    Record<string, boolean>
  >({});
  return (
    <section className="rounded-2xl border border-border bg-card/60 p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Question Review &amp; Explanations
          </h2>
          <p className="text-xs text-muted-foreground">
            Snapshot-verified answers and reasoning for every question.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenChange(
              openQuestionIds.length === questions.length
                ? []
                : questions.map((q) => q.questionId)
            )
          }
          className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {openQuestionIds.length === questions.length
            ? "Collapse all"
            : "Expand all"}
        </button>
      </div>

      <Accordion
        type="multiple"
        value={openQuestionIds}
        onValueChange={onOpenChange}
      >
        {questions.map((q, index) => (
          <AccordionItem
            key={q.questionId}
            value={q.questionId}
            id={`question-review-${q.questionId}`}
            className="scroll-mt-20"
          >
            <AccordionTrigger className="gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                    q.isCorrect
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                  )}
                >
                  {index + 1}
                </span>

                <div className="min-w-0 text-left">
                  <div className="text-sm font-medium text-foreground truncate">
                    {q.questionText}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2.5 text-xs text-muted-foreground">
                    <span>{q.topicName}</span>
                    <span
                      className={
                        q.isCorrect
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }
                    >
                      {q.isCorrect
                        ? "Correct"
                        : q.chosenIndex === null
                          ? "Unanswered"
                          : "Incorrect"}
                    </span>
                  </div>
                </div>
              </div>
            </AccordionTrigger>

            <AccordionContent className="space-y-4">
              <p className="text-sm text-foreground leading-relaxed">
                {q.questionText}
              </p>

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const isCorrectOpt = optIdx === q.correctIndex;
                  const isUserChoice = optIdx === q.chosenIndex;
                  const isWrongChoice = isUserChoice && !isCorrectOpt;

                  return (
                    <div
                      key={optIdx}
                      className={cn(
                        "rounded-lg border px-3.5 py-2.5 text-sm flex items-center justify-between gap-3",
                        isCorrectOpt &&
                          "border-emerald-500/40 bg-emerald-500/10 text-foreground",
                        isWrongChoice &&
                          "border-rose-500/40 bg-rose-500/10 text-foreground",
                        !isCorrectOpt &&
                          !isWrongChoice &&
                          "border-border bg-background/40 text-muted-foreground"
                      )}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="font-mono text-xs mt-0.5 opacity-75">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span>{opt}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        {isUserChoice && (
                          <span className="text-muted-foreground">
                            Your answer
                          </span>
                        )}
                        {isCorrectOpt && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        )}
                        {isWrongChoice && (
                          <XCircle className="h-4 w-4 text-rose-500" />
                        )}
                      </div>
                    </div>
                  );
                })}

                {q.chosenIndex === null && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    No answer was selected for this question (graded incorrect).
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  Reason / Explanation
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  {q.explanation}
                </p>
              </div>

              <div className="flex items-center justify-end pt-1">
                {reportedQuestionIds[q.questionId] ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    Reported
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setReportTarget({
                        questionId: q.questionId,
                        text: q.questionText,
                      })
                    }
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report Question
                  </Button>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {reportTarget && (
        <ReportQuestionModal
          open={Boolean(reportTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setReportTarget(null);
          }}
          assessmentId={assessmentId}
          questionId={reportTarget.questionId}
          questionText={reportTarget.text}
          onReported={(qId) =>
            setReportedQuestionIds((prev) => ({ ...prev, [qId]: true }))
          }
        />
      )}
    </section>
  );
}
