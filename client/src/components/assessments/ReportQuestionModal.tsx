import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Flag, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  REPORT_REASON_LABELS,
  submitQuestionReport,
  type ReportReason,
} from "@/lib/report.api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ReportQuestionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assessmentId: string;
  questionId: string;
  questionText: string;
  onReported?: (questionId: string) => void;
}

const REASON_OPTIONS: ReportReason[] = [
  "WRONG_ANSWER",
  "UNCLEAR",
  "WRONG_TOPIC",
  "OTHER",
];

export function ReportQuestionModal({
  open,
  onOpenChange,
  assessmentId,
  questionId,
  questionText,
  onReported,
}: ReportQuestionModalProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [reason, setReason] = useState<ReportReason>("WRONG_ANSWER");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alreadyReported, setAlreadyReported] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open && closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (open) {
      setReason("WRONG_ANSWER");
      setComment("");
      setErrorMessage(null);
      setAlreadyReported(false);
      setSubmitted(false);
    }
  }, [open, questionId]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const trimmedComment = comment.trim();
  const canSubmit =
    Boolean(token) &&
    !submitting &&
    !alreadyReported &&
    !submitted &&
    trimmedComment.length >= 1 &&
    trimmedComment.length <= 1000;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || submitting) return;

    if (trimmedComment.length === 0) {
      setErrorMessage("Please describe the issue (1–1000 characters).");
      return;
    }
    if (trimmedComment.length > 1000) {
      setErrorMessage("Comment must be 1000 characters or fewer.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      await submitQuestionReport(token, questionId, {
        assessmentId,
        reason,
        comment: trimmedComment,
      });
      setSubmitted(true);
      onReported?.(questionId);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        onOpenChange(false);
      }, 700);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAlreadyReported(true);
        onReported?.(questionId);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to submit report."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-950 border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-emerald-400" />
            <span>Report Question</span>
          </DialogTitle>
          <DialogDescription>
            Flag an inaccurate, unclear, or misclassified question for admin
            moderation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pt-1">
          <div className="rounded-lg border border-border bg-zinc-900/60 p-3 text-xs text-muted-foreground leading-relaxed line-clamp-3">
            {questionText}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-foreground">
              Reason
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REASON_OPTIONS.map((option) => {
                const selected = reason === option;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={submitting || alreadyReported || submitted}
                    onClick={() => setReason(option)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                      selected
                        ? "border-emerald-500/60 bg-emerald-500/10 text-foreground"
                        : "border-border bg-zinc-900/40 text-muted-foreground hover:text-foreground hover:border-foreground/30"
                    )}
                  >
                    {REPORT_REASON_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="report-comment"
                className="font-medium text-foreground"
              >
                Details
              </label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {trimmedComment.length}/1000
              </span>
            </div>
            <textarea
              id="report-comment"
              rows={3}
              maxLength={1000}
              disabled={submitting || alreadyReported || submitted}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Briefly explain what is wrong or unclear..."
              className="w-full rounded-lg border border-border bg-zinc-900/50 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500 disabled:opacity-60"
            />
          </div>

          {alreadyReported && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-300 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
              <span>Already reported — your earlier report is on file.</span>
            </div>
          )}

          {submitted && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Report submitted for moderation review.</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {alreadyReported || submitted ? "Close" : "Cancel"}
            </Button>
            {!alreadyReported && !submitted && (
              <Button type="submit" size="sm" disabled={!canSubmit}>
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Report"
                )}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
