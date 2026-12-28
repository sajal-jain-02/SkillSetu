import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bookmark,
  Check,
  Loader2,
  Play,
  Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_IN_ONE_MAX_SKILLS,
  SKILL_LEVEL_LABELS,
  type SkillLevel,
} from "@/lib/assessment.api";
import {
  activateTargetRole,
  analyzeJobDescription,
  fetchTargetRoles,
  type JdAnalysisResultDto,
  type TargetRoleDto,
} from "@/lib/role.api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { RoleAnalysisBreakdown } from "@/components/roles/RoleAnalysisBreakdown";
import { cn } from "@/lib/utils";

export function JobDescriptionPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const token = session?.access_token;

  const [savedJds, setSavedJds] = useState<TargetRoleDto[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedSaved, setSelectedSaved] = useState<TargetRoleDto | null>(null);
  const [jdText, setJdText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<JdAnalysisResultDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;

    fetchTargetRoles(token)
      .then((targets) => {
        if (!active) return;
        setSavedJds(targets.filter((t) => t.source === "JD"));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [token]);

  async function handleAnalyze(e: FormEvent) {
    e.preventDefault();
    if (!token || analyzing) return;
    setAnalyzing(true);
    setErrorMessage(null);
    setSelectedSaved(null);

    try {
      const result = await analyzeJobDescription(token, jdText, true);
      setAnalysis(result);
      const targets = await fetchTargetRoles(token);
      setSavedJds(targets.filter((t) => t.source === "JD"));
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "This service is currently unavailable."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleActivateSaved(target: TargetRoleDto) {
    if (!token || activatingId !== null) return;
    const previousJds = savedJds;
    const previousSelected = selectedSaved;

    // Optimistic UI: highlight active JD and show details immediately; roll back on error
    const optimisticTarget = { ...target, isActive: true };
    setSavedJds((prev) =>
      prev.map((item) => ({
        ...item,
        isActive: item.id === target.id,
      }))
    );
    setSelectedSaved(optimisticTarget);
    setAnalysis(null);
    setDrawerOpen(false);
    setActivatingId(target.id);
    setErrorMessage(null);

    try {
      const updated = await activateTargetRole(token, target.id);
      setSavedJds((prev) =>
        prev.map((item) => ({
          ...item,
          isActive: item.id === updated.id,
        }))
      );
      setSelectedSaved(updated);
    } catch (err) {
      setSavedJds(previousJds);
      setSelectedSaved(previousSelected);
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to activate saved JD."
      );
    } finally {
      setActivatingId(null);
    }
  }

  function startAssessmentWithSkills(
    skills: Array<{ skillId: string; level: SkillLevel }>
  ) {
    navigate("/assessments", {
      state: {
        prefillSkills: skills.slice(0, ALL_IN_ONE_MAX_SKILLS),
      },
    });
  }

  return (
    <div className="space-y-6 pb-10">
      <FullScreenLoader
        open={analyzing}
        title="Analyzing Job Description"
        subtitle="Extracting role needs, preparation plan, and matching quiz skills..."
      />

      {/* Full-Width Header with Saved JDs Drawer Trigger */}
      <header className="border-b border-[#1D1D24] pb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Job Description Analysis
          </h1>
          <p className="text-sm text-slate-400">
            Paste a job description to see what the role asks for, what you
            need, and what to prepare.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(analysis || selectedSaved) && (
            <button
              type="button"
              onClick={() => {
                setSelectedSaved(null);
                setAnalysis(null);
                setJdText("");
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15]"
            >
              <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
              <span>New JD</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15]"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#FACC15]" />
            <span>Saved JDs ({savedJds.length})</span>
          </button>
        </div>
      </header>

      {/* Visible Page-Level Error Banner */}
      {errorMessage && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Full-Width JD Input Form */}
      {!analysis && !selectedSaved && (
        <form
          onSubmit={handleAnalyze}
          className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 space-y-4"
        >
          <label
            htmlFor="jd-textarea"
            className="block text-sm font-semibold text-white"
          >
            Paste Job Description
          </label>
          <textarea
            id="jd-textarea"
            rows={9}
            required
            minLength={30}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste the role responsibilities, required stack, and qualifications here..."
            className="w-full rounded-lg border border-[#23232B] bg-[#050507] p-4 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#FACC15]/50"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              Minimum 30 characters. Saved automatically after analysis.
            </span>
            <Button
              type="submit"
              disabled={analyzing || jdText.trim().length < 30}
            >
              Analyze JD
            </Button>
          </div>
        </form>
      )}

      {/* Full-Screen / Full-Width Analysis Result */}
      {analysis && (
        <section className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#16161B] pb-5">
            <div className="space-y-1">
              <span className="text-xs font-mono text-[#FACC15]">
                Saved as Target Role
              </span>
              <h2 className="text-xl font-semibold text-white">
                {analysis.roleTitle}
              </h2>
            </div>

            {analysis.matchedSkills.length > 0 && (
              <Button
                type="button"
                onClick={() =>
                  startAssessmentWithSkills(
                    analysis.matchedSkills.map((s) => ({
                      skillId: s.skillId,
                      level: s.suggestedLevel,
                    }))
                  )
                }
              >
                <Play className="h-4 w-4" />
                Start Assessment
              </Button>
            )}
          </div>

          <RoleAnalysisBreakdown
            summaryLabel="What They Are Asking"
            summaryText={analysis.whatTheyAsk}
            needsLabel="Key Needs & Requirements"
            needs={analysis.needs}
            prepLabel="What You Have to Prepare"
            prepPlan={analysis.prepPlan}
            unmatchedLabel="Not yet in quiz bank (prepare separately):"
            unmatchedKeywords={analysis.unmatchedKeywords}
            skillsSection={
              <>
                <div className="text-xs text-slate-400">
                  Quiz-Bank Matched Skills ({analysis.matchedSkills.length}/
                  {ALL_IN_ONE_MAX_SKILLS} max in 1 run)
                </div>

                {analysis.matchedSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    None of the extracted skills are in the current quiz bank yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.matchedSkills.map((s) => (
                      <span
                        key={s.skillId}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#23232B] bg-[#131317] px-3 py-1.5 text-xs font-medium text-slate-100"
                      >
                        <span>{s.skillName}</span>
                        <span className="text-[#FACC15] font-mono">
                          {SKILL_LEVEL_LABELS[s.suggestedLevel]}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </>
            }
          />
        </section>
      )}

      {/* Full-Width View for a Selected Saved JD */}
      {!analysis && selectedSaved && (
        <section className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#16161B] pb-4">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {selectedSaved.name}
              </h2>
              <p className="text-xs text-slate-400">
                Saved Target Role ({selectedSaved.skills.length} skills)
              </p>
            </div>

            {selectedSaved.skills.length > 0 && (
              <Button
                type="button"
                onClick={() =>
                  startAssessmentWithSkills(
                    selectedSaved.skills.map((s) => ({
                      skillId: s.skillId,
                      level: s.targetLevel,
                    }))
                  )
                }
              >
                <Play className="h-4 w-4" />
                Start Assessment
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedSaved.skills.map((s) => (
              <span
                key={s.skillId}
                className="inline-flex items-center gap-2 rounded-lg border border-[#23232B] bg-[#131317] px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                <span>{s.skillName}</span>
                <span className="text-[#FACC15] font-mono">
                  {SKILL_LEVEL_LABELS[s.targetLevel]}
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Right-Side Slide-Over Drawer for Saved JDs */}
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent
          variant="drawer"
          className="bg-[#08080A] border-[#1D1D24] flex flex-col gap-5"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white">
              <Bookmark className="h-4 w-4 text-[#FACC15]" />
              <span>Saved Job Descriptions</span>
            </DialogTitle>
            <DialogDescription>
              Select any analyzed role to view its matched skills or activate it
              on your dashboard.
            </DialogDescription>
          </DialogHeader>

          {savedJds.length === 0 ? (
            <div className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 text-center text-xs text-slate-400">
              No saved job descriptions yet. Analyze a JD first and it will be
              stored here.
            </div>
          ) : (
            <div className="divide-y divide-[#16161B] border-y border-[#16161B] overflow-y-auto">
              {savedJds.map((item) => {
                const isViewed = selectedSaved?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "py-3.5 px-2.5 flex items-center justify-between gap-3 rounded-md",
                      isViewed && "bg-[#141418]"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSaved(item);
                        setAnalysis(null);
                        setDrawerOpen(false);
                      }}
                      className="min-w-0 text-left flex-1"
                    >
                      <div className="text-sm font-medium text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.skills.length} matched skills —{" "}
                        {item.isActive ? "Active" : "Saved"}
                      </div>
                    </button>

                    <Button
                      type="button"
                      size="sm"
                      variant={item.isActive ? "default" : "outline"}
                      disabled={item.isActive || activatingId !== null}
                      onClick={() => void handleActivateSaved(item)}
                      className="h-7 text-[11px] px-2.5 shrink-0"
                    >
                      {item.isActive ? (
                        <Check className="h-3 w-3" />
                      ) : activatingId === item.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Use"
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
