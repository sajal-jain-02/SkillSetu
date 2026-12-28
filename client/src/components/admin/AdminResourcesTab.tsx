import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  createManualNote,
  fetchAdminCurriculum,
  fetchAdminResources,
  refreshTopicVideos,
  updateAdminResource,
  type AdminResourceDto,
  type AdminSkillDto,
  type RefreshTopicVideosResponseDto,
  type ResourceType,
} from "@/lib/admin.api";
import type { SkillLevel } from "@/lib/report.api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminResourcesTabProps {
  refreshSignal?: number;
}

export function AdminResourcesTab({
  refreshSignal = 0,
}: AdminResourcesTabProps) {
  const { session } = useAuth();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasToken = Boolean(token);
  const initializedDefaultsRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<AdminSkillDto[]>([]);
  const [resources, setResources] = useState<AdminResourceDto[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localReload, setLocalReload] = useState(0);

  // Filters
  const [filterTopicId, setFilterTopicId] = useState("");
  const [filterLevel, setFilterLevel] = useState<"" | SkillLevel>("");
  const [filterType, setFilterType] = useState<"" | ResourceType>("");

  // Inline note edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create manual note form
  const [noteTopicId, setNoteTopicId] = useState("");
  const [noteLevel, setNoteLevel] = useState<SkillLevel>("BEGINNER");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [notePinned, setNotePinned] = useState(false);
  const [creatingNote, setCreatingNote] = useState(false);

  // Refresh YouTube videos form
  const [videoTopicId, setVideoTopicId] = useState("");
  const [videoLevel, setVideoLevel] = useState<"" | SkillLevel>("");
  const [videoForce, setVideoForce] = useState(false);
  const [refreshingVideos, setRefreshingVideos] = useState(false);
  const [videoResult, setVideoResult] = useState<
    RefreshTopicVideosResponseDto["summary"] | null
  >(null);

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

  useEffect(() => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;
    let active = true;
    fetchAdminCurriculum(currentToken)
      .then((list) => {
        if (!active) return;
        setSkills(list);
        const first = list.flatMap((s) => s.topics)[0];
        if (first && !initializedDefaultsRef.current) {
          initializedDefaultsRef.current = true;
          setNoteTopicId((prev) => prev || first.id);
          setNoteLevel(first.level);
          setVideoTopicId((prev) => prev || first.id);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Failed to load curriculum topics."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [hasToken]);

  useEffect(() => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchAdminResources(currentToken, {
      ...(filterTopicId ? { topicId: filterTopicId } : {}),
      ...(filterLevel ? { level: filterLevel } : {}),
      ...(filterType ? { type: filterType } : {}),
    })
      .then((rows) => {
        if (active) setResources(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load resources."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasToken, filterTopicId, filterLevel, filterType, refreshSignal, localReload]);

  async function handleToggleFlag(
    resource: AdminResourceDto,
    field: "pinned" | "hidden"
  ) {
    const currentToken = tokenRef.current;
    if (!currentToken || busyId) return;
    setBusyId(resource.id);
    setErrorMessage(null);
    try {
      await updateAdminResource(currentToken, resource.id, {
        [field]: !resource[field],
      });
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update resource."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveNoteEdit(resourceId: string) {
    const currentToken = tokenRef.current;
    if (!currentToken || busyId) return;
    const title = editTitle.trim();
    const content = editContent.trim();
    if (!title || !content) {
      setErrorMessage("Note title and content cannot be empty.");
      return;
    }

    setBusyId(resourceId);
    setErrorMessage(null);
    try {
      await updateAdminResource(currentToken, resourceId, { title, content });
      setEditingId(null);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save note."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    const currentToken = tokenRef.current;
    if (!currentToken || !noteTopicId || creatingNote) return;
    const title = noteTitle.trim();
    const content = noteContent.trim();
    if (!title || !content) {
      setErrorMessage("Note title and content cannot be empty.");
      return;
    }

    setCreatingNote(true);
    setErrorMessage(null);
    try {
      await createManualNote(currentToken, {
        topicId: noteTopicId,
        level: noteLevel,
        title,
        content,
        pinned: notePinned,
      });
      setNoteTitle("");
      setNoteContent("");
      setNotePinned(false);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to create manual note."
      );
    } finally {
      setCreatingNote(false);
    }
  }

  async function handleRefreshVideos(e: React.FormEvent) {
    e.preventDefault();
    const currentToken = tokenRef.current;
    if (!currentToken || !videoTopicId || refreshingVideos) return;

    setRefreshingVideos(true);
    setVideoResult(null);
    setErrorMessage(null);
    try {
      const res = await refreshTopicVideos(currentToken, {
        topicId: videoTopicId,
        ...(videoLevel ? { level: videoLevel } : {}),
        force: videoForce,
      });
      setVideoResult(res.summary);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to refresh topic videos."
      );
    } finally {
      setRefreshingVideos(false);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Top Split Forms: Create Manual Note + Refresh Topic Videos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual Note Form */}
        <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Create Manual Study Note
          </h2>
          <form
            onSubmit={(e) => void handleCreateNote(e)}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                aria-label="Study note topic"
                value={noteTopicId}
                onChange={(e) => {
                  const id = e.target.value;
                  setNoteTopicId(id);
                  const found = allTopics.find((t) => t.id === id);
                  if (found) setNoteLevel(found.level);
                }}
                className="w-full min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
              >
                {allTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.skillName} / {t.name} ({t.level})
                  </option>
                ))}
              </select>

              <select
                aria-label="Study note level"
                value={noteLevel}
                onChange={(e) => setNoteLevel(e.target.value as SkillLevel)}
                className="w-full min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
              >
                <option value="BEGINNER">BEGINNER</option>
                <option value="INTERMEDIATE">INTERMEDIATE</option>
                <option value="ADVANCED">ADVANCED</option>
              </select>
            </div>

            <input
              type="text"
              aria-label="Note title"
              required
              maxLength={200}
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title..."
              className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
            />
            <textarea
              aria-label="Note content"
              required
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Markdown / concise study note content..."
              className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-2 text-xs text-foreground"
            />
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={notePinned}
                  onChange={(e) => setNotePinned(e.target.checked)}
                />
                Pin to top
              </label>
              <Button
                type="submit"
                size="sm"
                disabled={creatingNote || !noteTopicId}
              >
                <Plus className="h-3.5 w-3.5" />
                {creatingNote ? "Creating..." : "Create Note"}
              </Button>
            </div>
          </form>
        </section>

        {/* Refresh Topic Videos */}
        <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-foreground">
                Refresh Topic YouTube Videos
              </h2>
              <p className="text-xs text-muted-foreground">
                Pre-fetch embeddable YouTube videos for a single topic into
                PostgreSQL.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleRefreshVideos(e)}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  aria-label="Video refresh topic"
                  value={videoTopicId}
                  onChange={(e) => setVideoTopicId(e.target.value)}
                  className="w-full min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                >
                  {allTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.skillName} / {t.name} ({t.level})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Video refresh level"
                  value={videoLevel}
                  onChange={(e) =>
                    setVideoLevel(e.target.value as "" | SkillLevel)
                  }
                  className="w-full min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                >
                  <option value="">Topic Default Level</option>
                  <option value="BEGINNER">BEGINNER</option>
                  <option value="INTERMEDIATE">INTERMEDIATE</option>
                  <option value="ADVANCED">ADVANCED</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={videoForce}
                    onChange={(e) => setVideoForce(e.target.checked)}
                  />
                  Force refresh (bypass cache)
                </label>

                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={refreshingVideos || !videoTopicId}
                >
                  <RefreshCw
                    className={cn(
                      "h-3.5 w-3.5",
                      refreshingVideos && "animate-spin"
                    )}
                  />
                  {refreshingVideos ? "Refreshing..." : "Refresh Videos"}
                </Button>
              </div>
            </form>
          </div>

          {videoResult && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 font-mono flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 font-sans font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {videoResult.skipped ? "Skipped" : "Refreshed"}
              </span>
              <span>processed: {videoResult.topicsProcessed}</span>
              <span>skipped: {videoResult.topicsSkipped}</span>
              <span>cached: {videoResult.videosCached}</span>
              {videoResult.reason && (
                <span className="text-amber-300">({videoResult.reason})</span>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Filter Bar & Resource List */}
      <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            Remedial Resources ({resources.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              aria-label="Filter resources by topic"
              value={filterTopicId}
              onChange={(e) => setFilterTopicId(e.target.value)}
              className="w-full sm:w-auto min-w-0 max-w-full rounded-lg border border-border bg-zinc-900/60 px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="">All Topics</option>
              {allTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.skillName} / {t.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter resources by level"
              value={filterLevel}
              onChange={(e) =>
                setFilterLevel(e.target.value as "" | SkillLevel)
              }
              className="rounded-lg border border-border bg-zinc-900/60 px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="">All Levels</option>
              <option value="BEGINNER">BEGINNER</option>
              <option value="INTERMEDIATE">INTERMEDIATE</option>
              <option value="ADVANCED">ADVANCED</option>
            </select>

            <select
              aria-label="Filter resources by type"
              value={filterType}
              onChange={(e) =>
                setFilterType(e.target.value as "" | ResourceType)
              }
              className="rounded-lg border border-border bg-zinc-900/60 px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="">All Types</option>
              <option value="NOTES">NOTES</option>
              <option value="VIDEO">VIDEO</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            <span>Loading resources...</span>
          </div>
        ) : resources.length === 0 ? (
          <div className="rounded-lg border border-border bg-zinc-900/40 p-8 text-center text-xs text-muted-foreground">
            No resources found for the selected filters.
          </div>
        ) : (
          <div className="space-y-3">
            {resources.map((res) => {
              const isEditing = editingId === res.id;
              const isBusy = busyId === res.id;
              const isVideo = res.type === "VIDEO";
              const channelTitle =
                typeof res.metadata?.channelTitle === "string"
                  ? res.metadata.channelTitle
                  : null;

              return (
                <article
                  key={res.id}
                  className={cn(
                    "rounded-lg border border-border bg-zinc-900/45 p-4 space-y-2.5",
                    res.hidden && "opacity-65"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-primary">
                        {res.type === "NOTES" ? "Notes" : "Video"}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {res.topic?.skill.name ?? "Skill"} /{" "}
                        {res.topic?.name ?? "Topic"} ({res.level})
                      </span>
                      {res.pinned && (
                        <span className="text-[11px] font-medium text-primary">
                          Pinned
                        </span>
                      )}
                      {res.hidden && (
                        <span className="text-[11px] font-medium text-rose-500 dark:text-rose-300">
                          Hidden
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleToggleFlag(res, "pinned")}
                        className="h-7 px-2 text-xs"
                      >
                        {res.pinned ? (
                          <>
                            <PinOff className="h-3 w-3" />
                            Unpin
                          </>
                        ) : (
                          <>
                            <Pin className="h-3 w-3" />
                            Pin
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleToggleFlag(res, "hidden")}
                        className="h-7 px-2 text-xs"
                      >
                        {res.hidden ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Unhide
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Hide
                          </>
                        )}
                      </Button>

                      {!isVideo && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (isEditing) {
                              setEditingId(null);
                            } else {
                              setEditingId(res.id);
                              setEditTitle(res.title);
                              setEditContent(res.content);
                            }
                          }}
                          className="h-7 px-2 text-xs"
                        >
                          {isEditing ? "Cancel" : "Edit Note"}
                        </Button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        aria-label="Edit note title"
                        maxLength={200}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-md border border-border bg-zinc-950 px-3 py-1.5 text-xs text-foreground"
                      />
                      <textarea
                        aria-label="Edit note content"
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-md border border-border bg-zinc-950 px-3 py-2 text-xs text-foreground"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleSaveNoteEdit(res.id)}
                          className="h-7 text-xs"
                        >
                          {isBusy ? "Saving..." : "Save Changes"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-sm font-medium text-foreground">
                        {res.title}
                      </div>
                      {isVideo ? (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <a
                            href={`https://www.youtube.com/watch?v=${encodeURIComponent(
                              res.content
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 transition-colors font-mono"
                          >
                            youtube.com/watch?v={res.content}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {channelTitle && <span>({channelTitle})</span>}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                          {res.content}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
