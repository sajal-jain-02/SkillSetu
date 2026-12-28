import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, Play, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { cn } from "@/lib/utils";
import {
  ALL_IN_ONE_MAX_SKILLS,
  SKILL_LEVEL_LABELS,
  abandonAssessment,
  fetchActiveAssessment,
  fetchSkillsCatalog,
  startAssessment,
  type ActiveAssessmentDto,
  type AssessmentMode,
  type SkillCatalogItemDto,
  type SkillLevel,
} from "@/lib/assessment.api";
import { ActiveAssessmentBanner } from "@/components/assessments/ActiveAssessmentBanner";
import { SkillCatalogBrowser } from "@/components/assessments/SkillCatalogBrowser";

interface SelectedSkillEntry {
  skill: SkillCatalogItemDto;
  level: SkillLevel;
}

const LEVELS: SkillLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

interface PrefillSkillItem {
  skillId: string;
  level?: SkillLevel;
}

interface AssessmentsLocationState {
  prefillSkills?: PrefillSkillItem[];
  preselectedSkillIds?: string[];
  defaultLevel?: SkillLevel;
  mode?: AssessmentMode;
}

export function AssessmentsSetupPage() {
  const { session, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const prefillAppliedRef = useRef(false);
  const loadedKeyRef = useRef<string | null>(null);
  const loadKey = token ? `${user?.id ?? ""}` : null;

  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<SkillCatalogItemDto[]>([]);
  const [activeAssessment, setActiveAssessment] =
    useState<ActiveAssessmentDto | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<AssessmentMode>("SINGLE");
  const [defaultLevel, setDefaultLevel] = useState<SkillLevel>("BEGINNER");
  const [selectedSkills, setSelectedSkills] = useState<SelectedSkillEntry[]>(
    []
  );
  const [starting, setStarting] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const activeToken = tokenRef.current;
    if (!activeToken || loadKey === null) {
      loadedKeyRef.current = null;
      return;
    }
    if (loadedKeyRef.current === loadKey) return;

    let active = true;
    const isInitialLoad = loadedKeyRef.current === null;

    async function load(accessToken: string, currentLoadKey: string) {
      if (isInitialLoad) {
        setLoading(true);
      }
      setErrorMessage(null);
      try {
        const [catalog, activeAttempt] = await Promise.all([
          fetchSkillsCatalog(accessToken),
          fetchActiveAssessment(accessToken),
        ]);
        if (!active) return;
        loadedKeyRef.current = currentLoadKey;
        setSkills(catalog);
        setActiveAssessment(activeAttempt);

        const locationState =
          location.state as AssessmentsLocationState | null;
        const prefill: PrefillSkillItem[] | undefined =
          locationState?.prefillSkills &&
          locationState.prefillSkills.length > 0
            ? locationState.prefillSkills
            : locationState?.preselectedSkillIds &&
                locationState.preselectedSkillIds.length > 0
              ? locationState.preselectedSkillIds.map((skillId) => ({
                  skillId,
                  level: locationState.defaultLevel ?? "BEGINNER",
                }))
              : undefined;

        if (!prefillAppliedRef.current && prefill && prefill.length > 0) {
          prefillAppliedRef.current = true;
          const catalogById = new Map(catalog.map((s) => [s.id, s]));
          const mapped: SelectedSkillEntry[] = [];
          for (const item of prefill) {
            const skill = catalogById.get(item.skillId);
            if (skill && mapped.length < ALL_IN_ONE_MAX_SKILLS) {
              mapped.push({
                skill,
                level:
                  item.level ?? locationState?.defaultLevel ?? "BEGINNER",
              });
            }
          }
          if (mapped.length > 0) {
            setMode(mapped.length === 1 ? "SINGLE" : "ALL_IN_ONE");
            setSelectedSkills(mapped);
            setDefaultLevel(mapped[0].level);
          }
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load skills catalog."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load(activeToken, loadKey);
    return () => {
      active = false;
    };
  }, [loadKey]);

  function handleModeChange(nextMode: AssessmentMode) {
    setMode(nextMode);
    setErrorMessage(null);
    if (nextMode === "SINGLE" && selectedSkills.length > 1) {
      setSelectedSkills((prev) => prev.slice(0, 1));
    }
  }

  function handleDefaultLevelChange(nextLevel: SkillLevel) {
    setDefaultLevel(nextLevel);
    setSelectedSkills((prev) =>
      prev.map((entry) => ({ ...entry, level: nextLevel }))
    );
  }

  function handleToggleSkill(skill: SkillCatalogItemDto) {
    setErrorMessage(null);
    setSelectedSkills((prev) => {
      const exists = prev.some((item) => item.skill.id === skill.id);
      if (exists) {
        return prev.filter((item) => item.skill.id !== skill.id);
      }
      if (mode === "SINGLE") {
        return [{ skill, level: defaultLevel }];
      }
      if (prev.length >= ALL_IN_ONE_MAX_SKILLS) {
        return prev;
      }
      return [...prev, { skill, level: defaultLevel }];
    });
  }

  function handleSkillLevelChange(skillId: string, level: SkillLevel) {
    setErrorMessage(null);
    setSelectedSkills((prev) =>
      prev.map((entry) =>
        entry.skill.id === skillId ? { ...entry, level } : entry
      )
    );
  }

  function handleRemoveSkill(skillId: string) {
    setErrorMessage(null);
    setSelectedSkills((prev) =>
      prev.filter((entry) => entry.skill.id !== skillId)
    );
  }

  async function handleAbandon(assessmentId: string) {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    setAbandoning(true);
    setErrorMessage(null);
    try {
      await abandonAssessment(activeToken, assessmentId);
      setActiveAssessment(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to abandon active assessment."
      );
    } finally {
      setAbandoning(false);
    }
  }

  async function handleStart() {
    const activeToken = tokenRef.current;
    if (!activeToken || selectedSkills.length === 0) return;
    setStarting(true);
    setErrorMessage(null);
    try {
      const created = await startAssessment(activeToken, {
        mode,
        skills: selectedSkills.map((entry) => ({
          skillId: entry.skill.id,
          level: entry.level,
        })),
      });
      navigate(`/assessments/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const activeAttempt = await fetchActiveAssessment(activeToken).catch(
          () => null
        );
        setActiveAssessment(activeAttempt);
      }
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to start assessment."
      );
    } finally {
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <FullScreenLoader
        open
        title="Loading skill catalog"
        subtitle="Preparing your randomized diagnostic builder..."
      />
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <FullScreenLoader
        open={starting}
        title="Starting diagnostic assessment"
        subtitle="Locking randomized questions and attempt snapshots..."
      />
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Diagnostic Assessment
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose your mode on the left, select skills on the right, and start
          your randomized quiz below.
        </p>
      </header>

      {activeAssessment && (
        <ActiveAssessmentBanner
          assessment={activeAssessment}
          abandoning={abandoning}
          onResume={(id) => navigate(`/assessments/${id}`)}
          onAbandon={handleAbandon}
        />
      )}

      {/* 2-Box Split: Sticky Mode & Selected Summary (Left) + Full Skill Catalog (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Choose Mode, Level & Selected Chips */}
        <section className="lg:col-span-4 lg:sticky lg:top-6 rounded-xl border border-border bg-card shadow-sm p-5 space-y-5">
          <div className="space-y-5">
            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Choose Mode
              </h2>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleModeChange("SINGLE")}
                  className={cn(
                    "w-full rounded-lg border p-3.5 text-left transition-colors",
                    mode === "SINGLE"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="text-sm font-semibold text-foreground">
                    Single Skill
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    1 skill, 2 randomized questions per topic
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeChange("ALL_IN_ONE")}
                  className={cn(
                    "w-full rounded-lg border p-3.5 text-left transition-colors",
                    mode === "ALL_IN_ONE"
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="text-sm font-semibold text-foreground">
                    All-in-One
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Up to {ALL_IN_ONE_MAX_SKILLS} skills, 6 randomized questions
                    per skill
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Level Calibration
              </span>
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-background/50 p-1">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleDefaultLevelChange(lvl)}
                    className={cn(
                      "flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                      defaultLevel === lvl
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {SKILL_LEVEL_LABELS[lvl]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Selected ({selectedSkills.length}
                  {mode === "ALL_IN_ONE" ? `/${ALL_IN_ONE_MAX_SKILLS}` : "/1"})
                </span>
              </div>

              {selectedSkills.length === 0 ? (
                <p className="text-xs text-muted-foreground border border-dashed border-border rounded-lg p-3">
                  Pick {mode === "SINGLE" ? "1 skill" : `1–${ALL_IN_ONE_MAX_SKILLS} skills`} from the
                  list on the right.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedSkills.map(({ skill, level }) => (
                    <div
                      key={skill.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground truncate">
                        {skill.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Level for ${skill.name}`}
                          value={level}
                          onChange={(e) =>
                            handleSkillLevelChange(
                              skill.id,
                              e.target.value as SkillLevel
                            )
                          }
                          className="rounded border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground focus:outline-none"
                        >
                          {LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {SKILL_LEVEL_LABELS[lvl]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill.id)}
                          aria-label={`Remove ${skill.name}`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-border">
            {errorMessage && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              disabled={
                selectedSkills.length === 0 ||
                starting ||
                activeAssessment !== null
              }
              onClick={handleStart}
              className="w-full"
            >
              {starting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting Assessment...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Assessment
                </>
              )}
            </Button>
          </div>
        </section>

        {/* Right: Full Skill Catalog */}
        <div className="lg:col-span-8">
          <SkillCatalogBrowser
            skills={skills}
            selectedSkillIds={selectedSkills.map((s) => s.skill.id)}
            mode={mode}
            maxReached={selectedSkills.length >= ALL_IN_ONE_MAX_SKILLS}
            searchQuery={searchQuery}
            catalogError={skills.length === 0 ? errorMessage : null}
            onSearchChange={setSearchQuery}
            onToggleSkill={handleToggleSkill}
          />
        </div>
      </div>
    </div>
  );
}
