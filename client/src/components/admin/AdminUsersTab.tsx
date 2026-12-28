import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Search,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  fetchAdminUserProfile,
  fetchAdminUsers,
  type AdminUserListItemDto,
  type AdminUserProfileDto,
} from "@/lib/admin.api";
import { SKILL_LEVEL_LABELS } from "@/lib/assessment.api";
import { cn } from "@/lib/utils";

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getGapStatusMeta(status: "SUSPECTED" | "LEARNING" | "CLEARED") {
  if (status === "CLEARED") {
    return {
      label: "Cleared",
      dotClass: "bg-emerald-400",
      textClass: "text-emerald-400",
    };
  }
  if (status === "LEARNING") {
    return {
      label: "Ready for Retest",
      dotClass: "bg-[#FACC15]",
      textClass: "text-[#FACC15]",
    };
  }
  return {
    label: "Pending Study",
    dotClass: "bg-amber-400",
    textClass: "text-amber-400",
  };
}

export function AdminUsersTab({ refreshSignal }: { refreshSignal: number }) {
  const { session } = useAuth();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasToken = Boolean(token);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(25);

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserListItemDto[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profile, setProfile] = useState<AdminUserProfileDto | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!hasToken || !tokenRef.current) return;
    let active = true;

    async function loadUsers() {
      setLoadingList(true);
      setListError(null);
      try {
        const res = await fetchAdminUsers(tokenRef.current!, {
          search: debouncedSearch,
          page,
          limit,
        });
        if (!active) return;
        setUsers(res.users);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (err) {
        if (!active) return;
        setListError(
          err instanceof Error ? err.message : "Failed to load users."
        );
      } finally {
        if (active) setLoadingList(false);
      }
    }

    void loadUsers();
    return () => {
      active = false;
    };
  }, [hasToken, debouncedSearch, page, limit, refreshSignal]);

  useEffect(() => {
    if (!hasToken || !tokenRef.current || !selectedUserId) {
      setProfile(null);
      setProfileError(null);
      return;
    }
    let active = true;

    async function loadProfile() {
      setLoadingProfile(true);
      setProfileError(null);
      try {
        const data = await fetchAdminUserProfile(
          tokenRef.current!,
          selectedUserId!
        );
        if (!active) return;
        setProfile(data);
      } catch (err) {
        if (!active) return;
        setProfileError(
          err instanceof Error ? err.message : "Failed to load user profile."
        );
      } finally {
        if (active) setLoadingProfile(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [hasToken, selectedUserId, refreshSignal]);

  function handleCopyId(id: string) {
    void navigator.clipboard?.writeText(id);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1500);
  }

  if (selectedUserId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedUserId(null);
              setProfile(null);
              setProfileError(null);
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Users
          </Button>
        </div>

        {loadingProfile ? (
          <div className="flex items-center justify-center py-16 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" />
            Loading user profile...
          </div>
        ) : profileError ? (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-400 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{profileError}</span>
          </div>
        ) : profile ? (
          <div className="space-y-6">
            {/* Profile Header */}
            <section className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-semibold tracking-tight text-foreground">
                      {profile.user.name}
                    </h2>
                    <span
                      className={cn(
                        "rounded-md border px-2 py-0.5 text-[11px] font-mono uppercase",
                        profile.user.role === "ADMIN"
                          ? "border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]"
                          : "border-border bg-background/50 text-muted-foreground"
                      )}
                    >
                      {profile.user.role}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground break-all">
                    {profile.user.email}
                  </p>
                </div>

                <div className="text-xs text-muted-foreground space-y-1 sm:text-right">
                  <div>
                    Joined:{" "}
                    <span className="text-foreground font-mono">
                      {formatDateTime(profile.user.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center sm:justify-end gap-1.5 font-mono">
                    <span className="truncate max-w-[260px]">
                      ID: {profile.user.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyId(profile.user.id)}
                      aria-label="Copy user ID"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copiedId === profile.user.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {profile.activeTargetRole && (
                <div className="border-t border-border pt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Active Role:</span>
                  <span className="font-medium text-foreground">
                    {profile.activeTargetRole.name}
                  </span>
                  <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                    {profile.activeTargetRole.source}
                  </span>
                </div>
              )}
            </section>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">
                  Total Exams
                </div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-foreground">
                  {profile.summary.totalExams}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">Passed</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-400">
                  {profile.summary.passedExams}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">Failed</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-rose-400">
                  {profile.summary.failedExams}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">
                  In Progress
                </div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-amber-400">
                  {profile.summary.inProgressExams}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">
                  Avg Score
                </div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#FACC15]">
                  {profile.summary.averageScorePct !== null
                    ? `${profile.summary.averageScorePct}%`
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <div className="text-[11px] text-muted-foreground">
                  Pending / Cleared Gaps
                </div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-foreground">
                  <span className="text-amber-400">
                    {profile.summary.pendingGaps}
                  </span>
                  <span className="text-muted-foreground mx-1">/</span>
                  <span className="text-emerald-400">
                    {profile.summary.clearedGaps}
                  </span>
                </div>
              </div>
            </div>

            {/* Exam History Table */}
            <section className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Exam &amp; Assessment History
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Every diagnostic and mini-retest started or completed by
                    this learner.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {profile.assessments.length} total
                </span>
              </div>

              {profile.assessments.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No assessments taken yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-background/50 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                        <th className="px-4 py-3 font-medium">Type</th>
                        <th className="px-4 py-3 font-medium">Skills / Topic</th>
                        <th className="px-4 py-3 font-medium">Score</th>
                        <th className="px-4 py-3 font-medium">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {profile.assessments.map((exam) => {
                        const timestamp = exam.submittedAt ?? exam.startedAt;
                        return (
                          <tr key={exam.id} className="hover:bg-background/30">
                            <td className="px-4 py-3 font-mono whitespace-nowrap text-muted-foreground">
                              {formatDateTime(timestamp)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-foreground">
                              {exam.type === "MINI_RETEST"
                                ? "Mini-Retest"
                                : exam.mode === "ALL_IN_ONE"
                                  ? "All-in-One"
                                  : "Single Skill"}
                            </td>
                            <td className="px-4 py-3">
                              {exam.retestTopic ? (
                                <span className="text-foreground">
                                  {exam.retestTopic.skillName} —{" "}
                                  {exam.retestTopic.topicName} (
                                  {SKILL_LEVEL_LABELS[exam.retestTopic.level]})
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {exam.skills.map((s, idx) => (
                                    <span
                                      key={`${exam.id}-${idx}`}
                                      className="rounded border border-border bg-background/60 px-2 py-0.5 text-[11px] text-foreground"
                                    >
                                      {s.skillName} (
                                      {SKILL_LEVEL_LABELS[s.level]})
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap text-foreground">
                              {exam.status === "COMPLETED"
                                ? `${exam.scorePct}% (${exam.correctCount}/${exam.totalQuestions})`
                                : `— (${exam.totalQuestions} Qs)`}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {exam.status === "IN_PROGRESS" ? (
                                <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                                  In Progress
                                </span>
                              ) : exam.status === "ABANDONED" ? (
                                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                                  Abandoned
                                </span>
                              ) : exam.passed ? (
                                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                  Passed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                                  Failed
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Skill Mastery & Competency Gaps */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Skill Mastery
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    {profile.skillProgress.length} assessed
                  </span>
                </div>

                {profile.skillProgress.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No skill levels assessed yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {profile.skillProgress.map((sp) => (
                      <div
                        key={sp.skillId}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">
                            {sp.skillName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {sp.category} · {formatDateTime(sp.lastAssessedAt)}
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded border px-2 py-0.5 text-[11px] font-mono",
                            sp.highestLevelCleared
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : "border-border text-muted-foreground"
                          )}
                        >
                          {sp.highestLevelCleared
                            ? SKILL_LEVEL_LABELS[sp.highestLevelCleared]
                            : "Not cleared"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Competency Gaps &amp; Pending Remediation
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    {profile.gaps.length} tracked
                  </span>
                </div>

                {profile.gaps.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No competency gaps recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {profile.gaps.map((gap) => {
                      const meta = getGapStatusMeta(gap.status);
                      return (
                        <div
                          key={gap.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-medium text-foreground truncate">
                              {gap.topicName}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {gap.skillName} · {SKILL_LEVEL_LABELS[gap.level]}{" "}
                              · {gap.attempts} failed · {gap.retestCount} retests
                            </div>
                          </div>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 shrink-0 font-medium",
                              meta.textClass
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                meta.dotClass
                              )}
                            />
                            {meta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls: Search by name/email/ID + Table page size */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search users by name, email, or ID"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, or user ID..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">{total} users</span>
          </div>

          <label className="flex items-center gap-2 text-muted-foreground">
            <span>Rows:</span>
            <select
              aria-label="Users per page"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-[#FACC15]"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {listError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{listError}</span>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {loadingList ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" />
            Loading users...
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {debouncedSearch
              ? `No users match "${debouncedSearch}".`
              : "No users found yet."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-background/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">User ID</th>
                  <th className="px-4 py-3 font-medium">Created At</th>
                  <th className="px-4 py-3 font-medium">
                    Exams (Pass / Fail / Active)
                  </th>
                  <th className="px-4 py-3 font-medium">Pending Gaps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {users.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className="cursor-pointer transition-colors hover:bg-background/40"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {u.name}
                        </span>
                        {u.role === "ADMIN" && (
                          <span className="rounded border border-[#FACC15]/40 bg-[#FACC15]/10 px-1.5 py-0.5 text-[10px] font-mono text-[#FACC15]">
                            ADMIN
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span title={u.id}>{u.id.slice(0, 8)}...</span>
                        <button
                          type="button"
                          aria-label={`Copy ID for ${u.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyId(u.id);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {copiedId === u.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">
                      {formatDateTime(u.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      <span className="text-foreground">{u.totalExams}</span>
                      <span className="text-muted-foreground"> (</span>
                      <span className="text-emerald-400">{u.passedExams}P</span>
                      <span className="text-muted-foreground"> / </span>
                      <span className="text-rose-400">{u.failedExams}F</span>
                      {u.inProgressExams > 0 && (
                        <>
                          <span className="text-muted-foreground"> / </span>
                          <span className="text-amber-400">
                            {u.inProgressExams} active
                          </span>
                        </>
                      )}
                      <span className="text-muted-foreground">)</span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {u.pendingGaps > 0 ? (
                        <span className="text-amber-400">
                          {u.pendingGaps} pending
                        </span>
                      ) : (
                        <span className="text-emerald-400">0 pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-mono tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
