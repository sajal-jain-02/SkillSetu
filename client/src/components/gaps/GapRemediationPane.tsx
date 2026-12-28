import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  Loader2,
  Play,
  PlaySquare,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { SKILL_LEVEL_LABELS } from "@/lib/assessment.api";
import {
  fetchGapResources,
  markGapStudied,
  startMiniRetest,
  type GapListItemDto,
  type GapResourceDto,
  type GapStatus,
} from "@/lib/gap.api";
import { renderSanitizedMarkdown } from "@/lib/markdown.util";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { cn } from "@/lib/utils";

const STATUS_META: Record<GapStatus, { label: string; dotClass: string }> = {
  SUSPECTED: {
    label: "Suspected",
    dotClass: "bg-amber-500",
  },
  LEARNING: {
    label: "Ready for Retest",
    dotClass: "bg-sky-400",
  },
  CLEARED: {
    label: "Cleared",
    dotClass: "bg-emerald-500",
  },
};

export function GapStatusDot({
  status,
  className,
}: {
  status: GapStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", meta.dotClass)} />
      <span>{meta.label}</span>
    </span>
  );
}

function GapStudyNotes({
  resources,
  loading,
}: {
  resources: GapResourceDto[];
  loading: boolean;
}) {
  const renderedNotes = useMemo(
    () =>
      resources
        .filter((res) => res.type === "NOTES")
        .map((res) => ({
          ...res,
          sanitizedHtml: renderSanitizedMarkdown(res.content),
        })),
    [resources]
  );

  if (loading) {
    return (
      <div className="space-y-3 py-4 animate-pulse">
        <div className="h-4 w-48 rounded bg-muted" />
        <div className="h-3 w-full rounded bg-muted/70" />
        <div className="h-3 w-5/6 rounded bg-muted/70" />
        <div className="h-3 w-2/3 rounded bg-muted/70" />
      </div>
    );
  }

  if (renderedNotes.length === 0) {
    return (
      <div className="py-6 border-y border-border/70 text-xs text-muted-foreground flex items-center gap-2.5">
        <BookOpen className="h-4 w-4 shrink-0" />
        <span>
          No study notes are stored for this topic yet. Confirm review below
          once you have studied this concept to unlock the 5-question
          mini-retest.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {renderedNotes.map((note) => (
        <article
          key={note.id}
          className="border-y border-border/70 py-5 space-y-3"
        >
          <h4 className="text-sm font-semibold tracking-tight text-foreground">
            {note.title}
          </h4>

          <div
            className="text-sm leading-relaxed text-muted-foreground space-y-2.5 [&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:pt-2 [&_h3]:text-sm [&_h3]:font-medium [&_h3]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-foreground [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted/70 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_strong]:text-foreground"
            dangerouslySetInnerHTML={{ __html: note.sanitizedHtml }}
          />
        </article>
      ))}
    </div>
  );
}

const YOUTUBE_VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{6,20}$/;

function extractChannelTitle(metadata: unknown): string | null {
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    "channelTitle" in metadata &&
    typeof (metadata as { channelTitle?: unknown }).channelTitle === "string"
  ) {
    const trimmed = (metadata as { channelTitle: string }).channelTitle.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function GapVideoVault({
  videos,
  loading,
}: {
  videos: GapResourceDto[];
  loading: boolean;
}) {
  if (loading || videos.length === 0) {
    return null;
  }

  const validVideos = videos
    .map((video) => {
      const videoId = video.content.trim();
      if (!YOUTUBE_VIDEO_ID_PATTERN.test(videoId)) {
        return null;
      }
      return {
        ...video,
        videoId,
        channelTitle: extractChannelTitle(video.metadata),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (validVideos.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4 border-t border-border/70 pt-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <PlaySquare className="h-4 w-4 text-slate-400 stroke-[1.5]" />
          <span>Video Tutorials</span>
        </div>
        <span className="text-xs font-mono tabular-nums text-muted-foreground">
          {validVideos.length}{" "}
          {validVideos.length === 1 ? "video" : "videos"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {validVideos.map((video) => {
          const embedUrl = `https://www.youtube-nocookie.com/embed/${video.videoId}`;
          const watchUrl = `https://www.youtube.com/watch?v=${video.videoId}`;

          return (
            <div
              key={video.id}
              className="rounded-lg border border-border/70 bg-zinc-950/60 overflow-hidden flex flex-col max-w-sm w-full"
            >
              <div className="aspect-video w-full bg-zinc-900">
                <iframe
                  src={embedUrl}
                  title={video.title}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>

              <div className="p-3.5 flex-1 flex flex-col items-start justify-between gap-2.5">
                <div className="w-full min-w-0 space-y-1">
                  <h4 className="text-xs font-medium text-foreground leading-snug line-clamp-2">
                    {video.title}
                  </h4>
                  {video.channelTitle && (
                    <p className="text-[11px] text-muted-foreground truncate">
                      {video.channelTitle}
                    </p>
                  )}
                </div>

                <a
                  href={watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#FACC15] hover:underline"
                >
                  <span>Watch on YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface GapRemediationPaneProps {
  gap: GapListItemDto;
  onGapUpdated: (updated: GapListItemDto) => void;
}

const gapResourcesCache = new Map<string, GapResourceDto[]>();

if (typeof window !== "undefined") {
  window.addEventListener("skillsetu:signout", () => {
    gapResourcesCache.clear();
  });
}

export function GapRemediationPane({
  gap,
  onGapUpdated,
}: GapRemediationPaneProps) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasToken = Boolean(token);

  const [resources, setResources] = useState<GapResourceDto[]>(
    () => gapResourcesCache.get(gap.id) ?? []
  );
  const [loadingNotes, setLoadingNotes] = useState(
    () => !gapResourcesCache.has(gap.id)
  );
  const [markingGapId, setMarkingGapId] = useState<string | null>(null);
  const [startingRetest, setStartingRetest] = useState(false);
  const [conflictActiveId, setConflictActiveId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setErrorMessage(null);
    setConflictActiveId(null);

    const currentToken = tokenRef.current;
    if (!currentToken) return;
    let active = true;

    const cached = gapResourcesCache.get(gap.id);
    if (cached) {
      setResources(cached);
      setLoadingNotes(false);
      return;
    }

    async function loadNotes(accessToken: string, gapId: string) {
      setLoadingNotes(true);
      try {
        const items = await fetchGapResources(accessToken, gapId);
        gapResourcesCache.set(gapId, items);
        if (active) setResources(items);
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load study notes."
          );
        }
      } finally {
        if (active) setLoadingNotes(false);
      }
    }

    void loadNotes(currentToken, gap.id);
    return () => {
      active = false;
    };
  }, [hasToken, gap.id]);

  async function handleToggleStudied(nextChecked: boolean) {
    const currentToken = tokenRef.current;
    const targetGap = gap;
    if (
      !currentToken ||
      markingGapId === targetGap.id ||
      targetGap.status === "CLEARED"
    ) {
      return;
    }
    const previousGap = targetGap;
    const optimisticGap: GapListItemDto = {
      ...targetGap,
      status: nextChecked ? "LEARNING" : "SUSPECTED",
      studiedAt: nextChecked ? new Date().toISOString() : null,
    };

    onGapUpdated(optimisticGap);
    setMarkingGapId(targetGap.id);
    setErrorMessage(null);
    try {
      const updated = await markGapStudied(
        currentToken,
        targetGap.id,
        nextChecked
      );
      onGapUpdated(updated);
    } catch (err) {
      onGapUpdated(previousGap);
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update study status."
      );
    } finally {
      setMarkingGapId((curr) => (curr === targetGap.id ? null : curr));
    }
  }

  async function handleStartMiniRetest() {
    const currentToken = tokenRef.current;
    if (!currentToken || startingRetest || gap.status !== "LEARNING") return;
    setStartingRetest(true);
    setErrorMessage(null);
    setConflictActiveId(null);
    try {
      const assessment = await startMiniRetest(currentToken, gap.id);
      navigate(`/assessments/${assessment.id}`);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 409 &&
        err.payload &&
        typeof err.payload === "object" &&
        "activeAssessmentId" in err.payload
      ) {
        setConflictActiveId(
          String(
            (err.payload as { activeAssessmentId: unknown }).activeAssessmentId
          )
        );
      }
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to start mini-retest."
      );
    } finally {
      setStartingRetest(false);
    }
  }

  const isMarkingThisGap = markingGapId === gap.id;
  const isStudied = gap.status === "LEARNING" || gap.status === "CLEARED";
  const canStartMiniRetest = gap.status === "LEARNING" && !startingRetest;
  const noteResources = resources.filter((r) => r.type === "NOTES");
  const videoResources = resources.filter((r) => r.type === "VIDEO");

  return (
    <div className="space-y-6">
      <FullScreenLoader
        open={startingRetest}
        title="Preparing Topic Mini-Retest"
        subtitle="Selecting 5 targeted questions for this topic..."
      />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
            <span>{gap.skillName}</span>
            <span>/</span>
            <span>{SKILL_LEVEL_LABELS[gap.level]}</span>
            <GapStatusDot status={gap.status} />
          </div>
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            {gap.topicName}
          </h3>
        </div>

        <div className="text-right text-xs font-mono text-muted-foreground tabular-nums">
          <div>{gap.retestCount} retests</div>
          {gap.attempts > 0 && <div>{gap.attempts} failed</div>}
        </div>
      </div>

      <GapStudyNotes resources={noteResources} loading={loadingNotes} />
      <GapVideoVault videos={videoResources} loading={loadingNotes} />

      <label className="flex items-start gap-3 cursor-pointer select-none">
        <Checkbox
          checked={isStudied}
          disabled={gap.status === "CLEARED" || isMarkingThisGap}
          onCheckedChange={(checked) =>
            void handleToggleStudied(checked === true)
          }
          className="mt-0.5"
        />
        <span className="text-sm text-foreground leading-snug">
          {gap.status === "CLEARED"
            ? "Topic cleared via 5-question mini-retest."
            : gap.status === "LEARNING"
              ? "Study confirmed — 5-question Topic Mini-Retest unlocked."
              : "I have reviewed the study notes for this topic and am ready for a 5-question mini-retest."}
        </span>
      </label>

      {errorMessage && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          {conflictActiveId && (
            <Link
              to={`/assessments/${conflictActiveId}`}
              className="inline-flex items-center gap-1 font-medium underline w-fit"
            >
              Resume Active Assessment
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        {gap.status !== "CLEARED" && (
          <Button
            type="button"
            disabled={!canStartMiniRetest}
            onClick={() => void handleStartMiniRetest()}
          >
            {startingRetest ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Preparing 5 Questions...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Topic Mini-Retest (5 Qs)
              </>
            )}
          </Button>
        )}

        <Button asChild variant="outline">
          <Link to="/assessments">
            <RotateCcw className="h-4 w-4" />
            Full Level Retest
          </Link>
        </Button>
      </div>
    </div>
  );
}
