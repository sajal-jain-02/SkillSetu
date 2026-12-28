import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Edit3,
  Loader2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchAdminCurriculum,
  fetchModerationQueue,
  generateQuestionsBatch,
  rejectReport,
  retireQuestion,
  type AdminSkillDto,
  type GenerateBatchQuestionsResponseDto,
  type ModerationQueueItemDto,
} from "@/lib/admin.api";
import { REPORT_REASON_LABELS, type SkillLevel } from "@/lib/report.api";
import { Button } from "@/components/ui/button";
import { AdminEditQuestionModal } from "@/components/admin/AdminEditQuestionModal";
import { cn } from "@/lib/utils";

interface AdminModerationTabProps {
  refreshSignal?: number;
}

type QueueFilter = "ALL" | "NEEDS_REVIEW" | "DRAFT" | "HIDDEN" | "REPORTED";

const STATUS_DOT: Record<string, string> = {
  NEEDS_REVIEW: "bg-amber-400",
  DRAFT: "bg-zinc-400",
  HIDDEN: "bg-rose-400",
  ACTIVE: "bg-emerald-400",
  VERIFIED: "bg-emerald-400",
  RETIRED: "bg-zinc-600",
};

export function AdminModerationTab({
  refreshSignal = 0,
}: AdminModerationTabProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ModerationQueueItemDto[]>([]);
  const [skills, setSkills] = useState<AdminSkillDto[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localReload, setLocalReload] = useState(0);

  const [filter, setFilter] = useState<QueueFilter>("ALL");
  const [editTarget, setEditTarget] = useState<ModerationQueueItemDto | null>(
    null
  );

  // Retire inline state
  const [retireTargetId, setRetireTargetId] = useState<string | null>(null);
  const [retireNote, setRetireNote] = useState("");
  const [retireBusy, setRetireBusy] = useState(false);

  // Reject report inline state
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectBusy, setRejectBusy] = useState(false);

  // AI Batch Generator state
  const [genTopicId, setGenTopicId] = useState("");
  const [genLevel, setGenLevel] = useState<SkillLevel>("BEGINNER");
  const [genCount, setGenCount] = useState(4);
  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState<
    GenerateBatchQuestionsResponseDto["summary"] | null
  >(null);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    Promise.all([fetchModerationQueue(token), fetchAdminCurriculum(token)])
      .then(([queueRes, curriculumRes]) => {
        if (!active) return;
        setItems(queueRes.items);
        setSkills(curriculumRes);
        if (!genTopicId && curriculumRes.length > 0) {
          const firstTopic = curriculumRes.flatMap((s) => s.topics)[0];
          if (firstTopic) {
            setGenTopicId(firstTopic.id);
            setGenLevel(firstTopic.level);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Failed to load moderation queue."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, refreshSignal, localReload]);

  const allTopics = useMemo(
    () =>
      skills.flatMap((skill) =>
        skill.topics.map((topic) => ({
          ...topic,
          skillName: skill.name,
        }))
      ),
    [skills]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === "ALL") return true;
      if (filter === "REPORTED") {
        return item.reports.some((r) => r.status === "OPEN");
      }
      return item.status === filter;
    });
  }, [items, filter]);

  async function handleGenerateBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !genTopicId || generating) return;

    const clampedCount = Math.max(1, Math.min(12, Math.floor(genCount) || 4));
    setGenerating(true);
    setGenError(null);
    setGenResult(null);

    try {
      const res = await generateQuestionsBatch(token, {
        topicId: genTopicId,
        level: genLevel,
        count: clampedCount,
      });
      setGenResult(res.summary);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : "AI batch generation failed."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleConfirmRetire(questionId: string) {
    if (!token || retireBusy) return;
    setRetireBusy(true);
    setErrorMessage(null);
    try {
      await retireQuestion(token, questionId, retireNote.trim() || undefined);
      setRetireTargetId(null);
      setRetireNote("");
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to retire question."
      );
    } finally {
      setRetireBusy(false);
    }
  }

  async function handleConfirmReject(reportId: string) {
    if (!token || rejectBusy) return;
    const trimmed = rejectNote.trim();
    if (trimmed.length === 0 || trimmed.length > 500) {
      setErrorMessage("Reject note must be 1–500 characters.");
      return;
    }
    setRejectBusy(true);
    setErrorMessage(null);
    try {
      await rejectReport(token, reportId, trimmed);
      setRejectTargetId(null);
      setRejectNote("");
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to reject report."
      );
    } finally {
      setRejectBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Batch Question Generator */}
      <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              AI Batch Question Generator
            </h2>
            <p className="text-xs text-muted-foreground">
              Generate candidate MCQs into PostgreSQL with Stage 2 Independent
              Solve Check.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleGenerateBatch(e)}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-2 lg:col-span-5 space-y-1">
            <label
              htmlFor="ai-gen-topic"
              className="text-xs font-medium text-muted-foreground"
            >
              Topic
            </label>
            <select
              id="ai-gen-topic"
              value={genTopicId}
              onChange={(e) => {
                const nextId = e.target.value;
                setGenTopicId(nextId);
                const found = allTopics.find((t) => t.id === nextId);
                if (found) setGenLevel(found.level);
              }}
              className="w-full min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
            >
              {allTopics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.skillName} / {topic.name} ({topic.level})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="ai-gen-level"
              className="text-xs font-medium text-muted-foreground"
            >
              Level
            </label>
            <select
              id="ai-gen-level"
              value={genLevel}
              onChange={(e) => setGenLevel(e.target.value as SkillLevel)}
              className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
            >
              <option value="BEGINNER">BEGINNER</option>
              <option value="INTERMEDIATE">INTERMEDIATE</option>
              <option value="ADVANCED">ADVANCED</option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="ai-gen-count"
              className="text-xs font-medium text-muted-foreground"
            >
              Count
            </label>
            <input
              id="ai-gen-count"
              type="number"
              min={1}
              max={12}
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value))}
              className="w-full rounded-lg border border-border bg-zinc-900/60 px-2.5 py-2 text-xs font-mono text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <Button
              type="submit"
              size="sm"
              disabled={generating || !genTopicId}
              className="w-full"
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                "Generate Pool"
              )}
            </Button>
          </div>
        </form>

        {genResult && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 flex flex-wrap items-center gap-4 font-mono">
            <span className="inline-flex items-center gap-1.5 font-sans font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Batch Complete
            </span>
            <span>requested: {genResult.requested}</span>
            <span>generated: {genResult.generated}</span>
            <span>activated: {genResult.activated}</span>
            <span>needsReview: {genResult.needsReview}</span>
            {genResult.skippedOffline && (
              <span className="text-amber-300">skippedOffline: true</span>
            )}
          </div>
        )}

        {genError && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{genError}</span>
          </div>
        )}
      </section>

      {/* Moderation Queue */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              Moderation Queue ({filteredItems.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Review flagged, hidden, draft, and solve-check-rejected questions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "NEEDS_REVIEW", label: "Needs Review" },
                { id: "REPORTED", label: "Open Reports" },
                { id: "HIDDEN", label: "Hidden" },
                { id: "DRAFT", label: "Draft" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  filter === tab.id
                    ? "border-emerald-500/50 bg-emerald-500/10 text-foreground"
                    : "border-border bg-zinc-900/40 text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-border bg-zinc-950/70 p-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            <span>Loading moderation queue...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-border bg-zinc-950/70 p-8 text-center text-xs text-muted-foreground">
            No questions match the selected filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const openReports = item.reports.filter(
                (r) => r.status === "OPEN"
              );
              const isRetiring = retireTargetId === item.id;

              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            STATUS_DOT[item.status] ?? "bg-zinc-400"
                          )}
                        />
                        {item.status}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.topic.skill.name} / {item.topic.name} (
                        {item.topic.level})
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Accuracy:{" "}
                        {item.accuracyPct !== null
                          ? `${item.accuracyPct}%`
                          : "—"}{" "}
                        ({item.answerCount} answers)
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditTarget(item)}
                        className="h-7 text-xs"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit &amp; Verify
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRetireTargetId(isRetiring ? null : item.id);
                          setRetireNote("");
                        }}
                        className="h-7 text-xs text-rose-400 hover:text-rose-300"
                      >
                        <Ban className="h-3 w-3" />
                        Retire
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm font-medium text-foreground leading-relaxed">
                    {item.text}
                  </p>

                  {isRetiring && (
                    <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 flex flex-col sm:flex-row gap-2 sm:items-center">
                      <input
                        type="text"
                        aria-label="Admin note for retiring this question"
                        maxLength={500}
                        value={retireNote}
                        onChange={(e) => setRetireNote(e.target.value)}
                        placeholder="Optional admin note for retiring this question..."
                        className="flex-1 rounded-md border border-border bg-zinc-900/70 px-3 py-1.5 text-xs text-foreground"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={retireBusy}
                          onClick={() => void handleConfirmRetire(item.id)}
                          className="h-7 text-xs"
                        >
                          {retireBusy ? "Retiring..." : "Confirm Retire"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setRetireTargetId(null)}
                          className="h-7 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {openReports.length > 0 && (
                    <div className="border-t border-border pt-3 space-y-2">
                      <div className="text-xs font-medium text-amber-300">
                        Open Learner Reports ({openReports.length})
                      </div>
                      <div className="space-y-2">
                        {openReports.map((report) => {
                          const isRejecting = rejectTargetId === report.id;
                          return (
                            <div
                              key={report.id}
                              className="rounded-lg border border-border bg-zinc-900/50 p-3 space-y-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-foreground">
                                    {REPORT_REASON_LABELS[report.reason]}
                                  </span>
                                  <span className="text-muted-foreground font-mono text-[11px]">
                                    by{" "}
                                    {report.user?.email ??
                                      report.user?.name ??
                                      report.userId}
                                  </span>
                                </div>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setRejectTargetId(
                                      isRejecting ? null : report.id
                                    );
                                    setRejectNote("");
                                  }}
                                  className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Reject Report
                                </Button>
                              </div>

                              <p className="text-muted-foreground leading-relaxed">
                                {report.comment}
                              </p>

                              {isRejecting && (
                                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                  <input
                                    type="text"
                                    aria-label="Reason for rejecting learner report"
                                    maxLength={500}
                                    value={rejectNote}
                                    onChange={(e) =>
                                      setRejectNote(e.target.value)
                                    }
                                    placeholder="Required reason for rejecting report (1–500 chars)..."
                                    className="flex-1 rounded-md border border-border bg-zinc-950 px-2.5 py-1.5 text-xs text-foreground"
                                  />
                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={
                                        rejectBusy ||
                                        rejectNote.trim().length === 0
                                      }
                                      onClick={() =>
                                        void handleConfirmReject(report.id)
                                      }
                                      className="h-7 text-xs"
                                    >
                                      {rejectBusy
                                        ? "Rejecting..."
                                        : "Confirm Reject"}
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setRejectTargetId(null)}
                                      className="h-7 text-xs"
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AdminEditQuestionModal
        question={editTarget}
        open={Boolean(editTarget)}
        onOpenChange={(next) => {
          if (!next) setEditTarget(null);
        }}
        onSaved={() => setLocalReload((n) => n + 1)}
      />
    </div>
  );
}
