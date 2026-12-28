import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ClipboardList,
  FileText,
  Flag,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchDashboardSummary,
  type DashboardSummaryDto,
} from "@/lib/dashboard.api";
import { fetchRoleReadiness, type RoleReadinessDto } from "@/lib/role.api";
import { SKILL_LEVEL_LABELS, type SkillLevel } from "@/lib/assessment.api";
import { PerformanceChart } from "@/components/dashboard/PerformanceChart";
import { SkillMasteryMatrix } from "@/components/dashboard/SkillMasteryMatrix";
import { ActiveGapsTray } from "@/components/dashboard/ActiveGapsTray";
import { MyReportsDrawer } from "@/components/dashboard/MyReportsDrawer";
import { AuroraText } from "@/components/ui/aurora-text";

const FLIP_PHRASES = [
  "competency gaps",
  "core fundamentals",
  "interview readiness",
  "technical depth",
] as const;

const LEVEL_RANK: Record<SkillLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

interface StoredResumeAudit {
  fileName: string;
  skills: Array<{
    skillId: string;
    skillName: string;
    suggestedLevel: SkillLevel;
  }>;
}

function readStoredResumeAudit(userId?: string): StoredResumeAudit | null {
  if (!userId) return null;
  try {
    const raw = sessionStorage.getItem(`skillsetu_resume_audit:${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredResumeAudit;
    if (
      !parsed ||
      typeof parsed.fileName !== "string" ||
      !Array.isArray(parsed.skills) ||
      parsed.skills.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function DashboardBentoSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-3.5">
          <div className="h-24 rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
          <div className="h-24 rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
          <div className="h-24 rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
        </div>
        <div className="lg:col-span-7 h-[312px] rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-64 rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
        <div className="lg:col-span-5 h-64 rounded-xl border border-[#1D1D24] bg-[#0C0C0F]" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user, session } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.name ?? "Learner";
  const isAdmin = user?.role === "ADMIN";
  const token = session?.access_token;

  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [readiness, setReadiness] = useState<RoleReadinessDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [reportsDrawerOpen, setReportsDrawerOpen] = useState(false);
  const [phraseIndex, setPhraseIndex] = useState(0);

  const resumeAudit = useMemo(
    () => readStoredResumeAudit(user?.id),
    [user?.id]
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % FLIP_PHRASES.length);
    }, 2500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoadingSummary(true);
    setErrorMessage(null);

    Promise.allSettled([
      fetchDashboardSummary(token),
      fetchRoleReadiness(token),
    ])
      .then(([summaryResult, readinessResult]) => {
        if (!active) return;
        const errors: string[] = [];

        if (summaryResult.status === "fulfilled") {
          setSummary(summaryResult.value);
        } else {
          setSummary(null);
          errors.push(
            summaryResult.reason instanceof Error
              ? summaryResult.reason.message
              : "Failed to load dashboard summary."
          );
        }

        if (readinessResult.status === "fulfilled") {
          setReadiness(readinessResult.value);
        } else {
          setReadiness(null);
          errors.push(
            readinessResult.reason instanceof Error
              ? readinessResult.reason.message
              : "Failed to load role readiness."
          );
        }

        setErrorMessage(errors.length > 0 ? errors[0] : null);
      })
      .finally(() => {
        if (active) setLoadingSummary(false);
      });

    return () => {
      active = false;
    };
  }, [token, reloadCount]);

  const completedAssessments = summary?.completedAssessments ?? 0;

  const pendingJdSkills = useMemo(() => {
    if (!readiness?.targetRole || readiness.targetRole.source !== "JD") {
      return [];
    }
    return readiness.skills.filter((s) => !s.met);
  }, [readiness]);

  const resumeProgress = useMemo(() => {
    if (!resumeAudit) return null;
    const masteryMap = new Map(
      (summary?.skillMastery ?? []).map((m) => [m.skillId, m.highestLevelCleared])
    );

    const completed: Array<{ skillId: string; skillName: string }> = [];
    const remaining: Array<{
      skillId: string;
      skillName: string;
      suggestedLevel: SkillLevel;
    }> = [];

    for (const item of resumeAudit.skills) {
      const cleared = masteryMap.get(item.skillId) ?? null;
      const clearedRank = cleared ? LEVEL_RANK[cleared] : 0;
      if (clearedRank >= LEVEL_RANK[item.suggestedLevel]) {
        completed.push({ skillId: item.skillId, skillName: item.skillName });
      } else {
        remaining.push(item);
      }
    }

    return {
      fileName: resumeAudit.fileName,
      totalCount: resumeAudit.skills.length,
      completed,
      remaining,
    };
  }, [resumeAudit, summary?.skillMastery]);

  const showPendingJd = Boolean(
    pendingJdSkills.length > 0 && readiness?.targetRole
  );
  const showResumeProgress = Boolean(
    resumeProgress !== null && resumeProgress.totalCount > 0
  );

  const entryCards = [
    {
      to: "/assessments",
      title: "Manual Assessment",
      description: "Pick skills yourself and start a quiz",
      icon: ClipboardList,
    },
    {
      to: "/roles/jd",
      title: "Job Description",
      description: "Give the job description to find your skills",
      icon: FileText,
    },
    {
      to: "/roles/resume",
      title: "Resume PDF",
      description: "Upload your resume and find the skills",
      icon: Upload,
    },
  ] as const;

  const currentPhrase = FLIP_PHRASES[phraseIndex] ?? FLIP_PHRASES[0];

  return (
    <div className="relative space-y-5">
      <div className="relative z-10 space-y-5">
      {/* Header with Bigger Aurora Name + Flip-Word Tagline */}
      <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight text-white">
            Welcome,{" "}
            <AuroraText className="font-bold pb-0 leading-tight">
              {displayName}
            </AuroraText>
          </h1>

          <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-400">
            <span>Master your</span>
            <span className="inline-flex h-7 items-center overflow-hidden rounded-md border border-[#1D1D24] bg-[#0C0C0F] px-2.5 py-0.5 text-xs font-medium text-[#FACC15]">
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentPhrase}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="whitespace-nowrap"
                >
                  {currentPhrase}
                </motion.span>
              </AnimatePresence>
            </span>
            <span>with objective diagnostics</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {loadingSummary
              ? "Loading workspace..."
              : summary
                ? `${completedAssessments} diagnostic${completedAssessments === 1 ? "" : "s"} completed`
                : "Workspace unavailable"}
          </span>

          <button
            type="button"
            onClick={() => setReportsDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15]"
          >
            <Flag className="h-3.5 w-3.5 text-[#FACC15]" />
            <span>My Reports</span>
          </button>
        </div>
      </header>

      {!loadingSummary && errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadCount((c) => c + 1)}
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/25"
          >
            Retry
          </button>
        </div>
      )}

      {loadingSummary ? (
        <DashboardBentoSkeleton />
      ) : summary ? (
        <>
          {/* Row 1 — 5 : 7 Split (Bigger 3D Hover Cards + Performance Chart) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 flex flex-col gap-3 h-full">
              {entryCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className="group flex-1 flex items-center justify-between gap-4 rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-[#FACC15] hover:bg-[#141418]"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#23232B] bg-[#131317] text-slate-300 transition-colors duration-200 group-hover:bg-[#FACC15]/10 group-hover:text-[#FACC15]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="text-base font-semibold text-white">
                          {card.title}
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {card.description}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-semibold text-[#FACC15] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      Start
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="lg:col-span-7">
              <PerformanceChart
                history={summary?.performanceHistory ?? []}
                compact
              />
            </div>
          </section>

          {/* Row 2 — 7 : 5 Reversed Split (Skill Matrix hugs content; Active Gaps beside it) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <SkillMasteryMatrix items={summary?.skillMastery ?? []} />
            </div>
            <div className="lg:col-span-5">
              <ActiveGapsTray gaps={summary?.activeGaps ?? []} />
            </div>
          </section>

          {/* Row 3 — 5 : 7 Split (JD & Resume Progress or Clear Empty State) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 flex flex-col justify-between gap-4">
              {showPendingJd && readiness?.targetRole ? (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold tracking-tight text-white">
                        Pending JD Assessments
                      </h2>
                      <span className="rounded-md border border-[#23232B] bg-[#131317] px-2 py-0.5 text-[11px] font-mono tabular-nums text-[#FACC15]">
                        {pendingJdSkills.length} pending
                      </span>
                    </div>

                    <div className="text-xs font-medium text-slate-200">
                      {readiness.targetRole.name}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400">
                        Remaining skills:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pendingJdSkills.map((skill) => (
                          <span
                            key={skill.skillId}
                            className="rounded-md border border-[#23232B] bg-[#131317] px-2.5 py-1 text-xs text-slate-200"
                          >
                            {skill.skillName} (
                            {SKILL_LEVEL_LABELS[skill.targetLevel]})
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        navigate("/assessments", {
                          state: {
                            prefillSkills: pendingJdSkills
                              .slice(0, 4)
                              .map((s) => ({
                                skillId: s.skillId,
                                level: s.targetLevel,
                              })),
                          },
                        })
                      }
                      className="rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-black transition-opacity hover:opacity-90"
                    >
                      Continue
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col justify-between gap-4 h-full">
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-semibold tracking-tight text-white">
                      Pending JD Assessments
                    </h2>
                    <p className="text-xs text-slate-400">
                      No active job description assessment found yet. Paste a JD
                      to match role requirements against your skills.
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/roles/jd"
                      className="rounded-lg border border-[#1D1D24] bg-[#131317] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15] hover:text-[#FACC15]"
                    >
                      Add Job Description
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 flex flex-col justify-between gap-4">
              {showResumeProgress && resumeProgress ? (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold tracking-tight text-white">
                        Resume Skill Progress
                      </h2>
                      <span className="text-xs font-mono tabular-nums text-slate-300">
                        {resumeProgress.completed.length} of{" "}
                        {resumeProgress.totalCount} cleared
                      </span>
                    </div>

                    <div className="text-xs font-mono text-slate-400 truncate">
                      {resumeProgress.fileName}
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1D1D24]">
                      <div
                        className="h-full bg-[#FACC15] transition-[width] duration-300"
                        style={{
                          width: `${Math.round(
                            (resumeProgress.completed.length /
                              resumeProgress.totalCount) *
                              100
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1.5">
                        <span className="inline-block rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#10B981]">
                          Completed
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {resumeProgress.completed.length === 0 ? (
                            <span className="text-xs text-slate-500">
                              None yet
                            </span>
                          ) : (
                            resumeProgress.completed.map((s) => (
                              <span
                                key={s.skillId}
                                className="rounded-md border border-[#23232B] bg-[#131317] px-2 py-1 text-xs text-slate-200"
                              >
                                {s.skillName}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="inline-block rounded-md border border-[#FACC15]/40 bg-[#0C0C0F] px-2 py-0.5 text-[11px] font-medium text-[#FACC15]">
                          Remaining
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {resumeProgress.remaining.length === 0 ? (
                            <span className="text-xs text-[#10B981]">
                              All cleared
                            </span>
                          ) : (
                            resumeProgress.remaining.map((s) => (
                              <span
                                key={s.skillId}
                                className="rounded-md border border-[#23232B] bg-[#131317] px-2 py-1 text-xs text-slate-200"
                              >
                                {s.skillName}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {resumeProgress.remaining.length > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          navigate("/assessments", {
                            state: {
                              prefillSkills: resumeProgress.remaining
                                .slice(0, 4)
                                .map((s) => ({
                                  skillId: s.skillId,
                                  level: s.suggestedLevel,
                                })),
                            },
                          })
                        }
                        className="rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-black transition-opacity hover:opacity-90"
                      >
                        Continue
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col justify-between gap-4 h-full">
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-semibold tracking-tight text-white">
                      Resume Skill Progress
                    </h2>
                    <p className="text-xs text-slate-400">
                      No resume uploaded yet. Upload your Resume PDF to extract
                      matching skills and track your assessment progress here.
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/roles/resume"
                      className="rounded-lg border border-[#1D1D24] bg-[#131317] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15] hover:text-[#FACC15]"
                    >
                      Upload Resume PDF
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}

      {/* Admin Quick Link */}
      {isAdmin && (
        <section className="border-t border-[#16161B] pt-4 flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs text-slate-400">
            Administrator access enabled for moderation, telemetry, curriculum,
            and resource controls.
          </span>
          <Link
            to="/admin"
            className="text-xs font-semibold text-[#FACC15] hover:underline"
          >
            Open Admin Portal
          </Link>
        </section>
      )}
      </div>

      <MyReportsDrawer
        open={reportsDrawerOpen}
        onOpenChange={setReportsDrawerOpen}
      />
    </div>
  );
}
