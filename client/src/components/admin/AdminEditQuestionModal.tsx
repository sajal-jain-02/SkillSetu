import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  editAndVerifyQuestion,
  type ModerationQueueItemDto,
} from "@/lib/admin.api";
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

interface AdminEditQuestionModalProps {
  question: ModerationQueueItemDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function AdminEditQuestionModal({
  question,
  open,
  onOpenChange,
  onSaved,
}: AdminEditQuestionModalProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [text, setText] = useState("");
  const [options, setOptions] = useState<[string, string, string, string]>([
    "",
    "",
    "",
    "",
  ]);
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [explanation, setExplanation] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "VERIFIED">("VERIFIED");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!question || !open) return;
    setText(question.text);
    const padded: [string, string, string, string] = [
      question.options[0] ?? "",
      question.options[1] ?? "",
      question.options[2] ?? "",
      question.options[3] ?? "",
    ];
    setOptions(padded);
    setCorrectIndex(
      question.correctIndex >= 0 && question.correctIndex <= 3
        ? question.correctIndex
        : 0
    );
    setExplanation(question.explanation);
    setStatus(question.status === "ACTIVE" ? "ACTIVE" : "VERIFIED");
    setAdminNote("");
    setErrorMessage(null);
  }, [question, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !question || saving) return;

    const trimmedText = text.trim();
    const trimmedOptions = options.map((opt) => opt.trim());
    const trimmedExplanation = explanation.trim();
    const trimmedNote = adminNote.trim();

    if (trimmedText.length < 5) {
      setErrorMessage("Question text must be at least 5 characters.");
      return;
    }
    if (trimmedOptions.some((opt) => opt.length === 0)) {
      setErrorMessage("All 4 options must be non-empty.");
      return;
    }
    if (correctIndex < 0 || correctIndex > 3) {
      setErrorMessage("Correct index must be between 0 and 3.");
      return;
    }
    if (trimmedExplanation.length === 0) {
      setErrorMessage("Explanation cannot be empty.");
      return;
    }
    if (trimmedNote.length > 500) {
      setErrorMessage("Admin note must be 500 characters or fewer.");
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      await editAndVerifyQuestion(token, question.id, {
        text: trimmedText,
        options: trimmedOptions,
        correctIndex,
        explanation: trimmedExplanation,
        status,
        ...(trimmedNote ? { adminNote: trimmedNote } : {}),
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save question."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open && Boolean(question)} onOpenChange={onOpenChange}>
      {question && (
        <DialogContent className="bg-zinc-950 border-border max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Edit &amp; Verify Question</span>
            </DialogTitle>
            <DialogDescription>
              {question.topic.skill.name} / {question.topic.name} (
              {question.topic.level})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-q-text"
                className="text-xs font-medium text-foreground"
              >
                Question Text
              </label>
              <textarea
                id="edit-q-text"
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-foreground">
                Options &amp; Correct Answer
              </div>
              <div className="space-y-2">
                {options.map((opt, idx) => {
                  const isCorrect = correctIndex === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCorrectIndex(idx)}
                        title={`Mark option ${letter} as correct`}
                        className={cn(
                          "h-8 w-8 shrink-0 rounded-md border text-xs font-mono font-semibold transition-colors",
                          isCorrect
                            ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                            : "border-border bg-zinc-900/50 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {letter}
                      </button>
                      <input
                        type="text"
                        aria-label={`Option ${letter}`}
                        value={opt}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [
                            ...options,
                          ] as [string, string, string, string];
                          next[idx] = e.target.value;
                          setOptions(next);
                        }}
                        placeholder={`Option ${letter}`}
                        className="flex-1 rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-q-explanation"
                className="text-xs font-medium text-foreground"
              >
                Explanation
              </label>
              <textarea
                id="edit-q-explanation"
                rows={2}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-q-status"
                  className="text-xs font-medium text-foreground"
                >
                  Target Status
                </label>
                <select
                  id="edit-q-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "ACTIVE" | "VERIFIED")
                  }
                  className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                >
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="ACTIVE">ACTIVE</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-q-note"
                  className="text-xs font-medium text-foreground"
                >
                  Admin Note (optional)
                </label>
                <input
                  id="edit-q-note"
                  type="text"
                  maxLength={500}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Note for open reports..."
                  className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                />
              </div>
            </div>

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
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save & Verify"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
