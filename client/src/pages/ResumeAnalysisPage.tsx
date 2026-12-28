import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  FileUp,
  History,
  Play,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_IN_ONE_MAX_SKILLS,
  SKILL_LEVEL_LABELS,
  type SkillLevel,
} from "@/lib/assessment.api";
import {
  analyzeResumePdf,
  type MatchedSkillItemDto,
  type ResumeAnalysisResultDto,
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

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const LEVELS: SkillLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

interface StoredResumeAuditEntry {
  id: string;
  fileName: string;
  analyzedAt: string;
  analysis: ResumeAnalysisResultDto;
}

function getAuditsStorageKey(userId?: string): string | null {
  return userId ? `skillsetu_resume_audits:${userId}` : null;
}

function getLatestAuditStorageKey(userId?: string): string | null {
  return userId ? `skillsetu_resume_audit:${userId}` : null;
}

function readSavedAudits(storageKey: string | null): StoredResumeAuditEntry[] {
  if (!storageKey) return [];
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredResumeAuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ResumeAnalysisPage() {
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const token = session?.access_token;
  const auditsStorageKey = getAuditsStorageKey(user?.id);
  const latestAuditStorageKey = getLatestAuditStorageKey(user?.id);

  const [savedAudits, setSavedAudits] = useState<StoredResumeAuditEntry[]>(() =>
    readSavedAudits(auditsStorageKey)
  );
  const loadedKeyRef = useRef<string | null>(auditsStorageKey);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeAuditId, setActiveAuditId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ResumeAnalysisResultDto | null>(null);
  const [editableSkills, setEditableSkills] = useState<MatchedSkillItemDto[]>(
    []
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (loadedKeyRef.current !== auditsStorageKey) {
      loadedKeyRef.current = auditsStorageKey;
      setSavedAudits(readSavedAudits(auditsStorageKey));
      return;
    }
    if (!auditsStorageKey) return;
    try {
      sessionStorage.setItem(auditsStorageKey, JSON.stringify(savedAudits));
    } catch {
      // Ignore storage quota errors
    }
  }, [auditsStorageKey, savedAudits]);

  async function processFile(file: File) {
    setErrorMessage(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMessage("Please upload a .pdf file.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMessage("PDF exceeds the 5MB size limit.");
      return;
    }
    if (!token) return;

    setFileName(file.name);
    setAnalyzing(true);
    setAnalysis(null);

    try {
      const result = await analyzeResumePdf(token, file);
      setAnalysis(result);
      setEditableSkills(result.suggestedSkills);

      const entry: StoredResumeAuditEntry = {
        id: `${Date.now()}`,
        fileName: file.name,
        analyzedAt: new Date().toISOString(),
        analysis: result,
      };
      setActiveAuditId(entry.id);
      setSavedAudits((prev) => [entry, ...prev].slice(0, 10));

      if (latestAuditStorageKey) {
        try {
          sessionStorage.setItem(
            latestAuditStorageKey,
            JSON.stringify({
              fileName: file.name,
              skills: result.suggestedSkills.map((s) => ({
                skillId: s.skillId,
                skillName: s.skillName,
                suggestedLevel: s.suggestedLevel,
              })),
            })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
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

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function handleStartAssessment() {
    navigate("/assessments", {
      state: {
        prefillSkills: editableSkills
          .slice(0, ALL_IN_ONE_MAX_SKILLS)
          .map((s) => ({
            skillId: s.skillId,
            level: s.suggestedLevel,
          })),
      },
    });
  }

  function handleOpenSavedAudit(entry: StoredResumeAuditEntry) {
    setActiveAuditId(entry.id);
    setFileName(entry.fileName);
    setAnalysis(entry.analysis);
    setEditableSkills(entry.analysis.suggestedSkills);
    setErrorMessage(null);
    setDrawerOpen(false);
  }

  return (
    <div className="space-y-6 pb-10">
      <FullScreenLoader
        open={analyzing}
        title="Analyzing Resume Safely"
        subtitle="Scrubbing personal details in memory and mapping skill levels..."
      />

      {/* Full-Width Header with Saved Audits Drawer Trigger */}
      <header className="border-b border-[#1D1D24] pb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Resume Analysis
          </h1>
          <p className="text-sm text-slate-400">
            Upload your PDF resume for anonymized analysis. Personal details are
            scrubbed in memory and the PDF is discarded immediately.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {analysis && (
            <button
              type="button"
              onClick={() => {
                setAnalysis(null);
                setEditableSkills([]);
                setFileName(null);
                setActiveAuditId(null);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15]"
            >
              <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
              <span>New Resume</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FACC15]"
          >
            <History className="h-3.5 w-3.5 text-[#FACC15]" />
            <span>Saved Audits ({savedAudits.length})</span>
          </button>
        </div>
      </header>

      {/* Full-Width Upload Box */}
      {!analysis && (
        <section className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 sm:p-8 space-y-5">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#23232B] bg-[#050507]/70 p-12 text-center cursor-pointer hover:border-[#FACC15]/60 focus-within:ring-2 focus-within:ring-[#FACC15]/50 transition-colors"
          >
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              disabled={analyzing}
              className="sr-only"
            />
            <FileUp className="h-8 w-8 text-[#FACC15]" />
            <div className="space-y-1">
              <div className="text-sm font-medium text-white">
                {fileName
                  ? `Uploaded: ${fileName}`
                  : "Drop your Resume PDF here or click to browse"}
              </div>
              <div className="text-xs text-slate-400">PDF only, max 5MB</div>
            </div>
          </label>

          <div className="flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
            <span>
              Emails, phone numbers, URLs, addresses, and header names are
              scrubbed before AI analysis. Self-claimed skills are only verified
              by your quiz score.
            </span>
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>
      )}

      {/* Full-Width / Full-Screen Resume Analysis Result */}
      {analysis && (
        <section className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#16161B] pb-5">
            <div className="space-y-1">
              {fileName && (
                <span className="text-xs font-mono text-[#FACC15]">
                  {fileName}
                </span>
              )}
              <h2 className="text-xl font-semibold text-white">
                Resume Analysis &amp; Suggested Diagnostic
              </h2>
            </div>

            {editableSkills.length > 0 && (
              <Button type="button" onClick={handleStartAssessment}>
                <Play className="h-4 w-4" />
                Start Assessment
              </Button>
            )}
          </div>

          <RoleAnalysisBreakdown
            summaryLabel="Profile Summary"
            summaryText={analysis.profileSummary}
            needsLabel="Verification Needs"
            needs={analysis.needs}
            prepLabel="What to Prepare"
            prepPlan={analysis.prepPlan}
            unmatchedLabel="Additional skills mentioned (not yet in quiz bank):"
            unmatchedKeywords={analysis.unmatchedKeywords}
            skillsSection={
              <>
                <div className="text-xs text-slate-400">
                  Editable Skills ({editableSkills.length}/
                  {ALL_IN_ONE_MAX_SKILLS} max in 1 run)
                </div>

                {editableSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No quiz-bank skills matched yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {editableSkills.map((skill) => (
                      <div
                        key={skill.skillId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#23232B] bg-[#131317] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">
                            {skill.skillName}
                          </span>
                          <span className="rounded bg-[#FACC15]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#FACC15]">
                            {skill.label ?? "AI suggestion"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Suggested level for ${skill.skillName}`}
                            value={skill.suggestedLevel}
                            onChange={(e) =>
                              setEditableSkills((prev) =>
                                prev.map((s) =>
                                  s.skillId === skill.skillId
                                    ? {
                                        ...s,
                                        suggestedLevel: e.target
                                          .value as SkillLevel,
                                      }
                                    : s
                                )
                              )
                            }
                            className="rounded border border-[#23232B] bg-[#0C0C0F] px-2 py-1 text-xs text-slate-100"
                          >
                            {LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {SKILL_LEVEL_LABELS[lvl]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setEditableSkills((prev) =>
                                prev.filter((s) => s.skillId !== skill.skillId)
                              )
                            }
                            aria-label={`Remove ${skill.skillName}`}
                            className="text-slate-400 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            }
          />
        </section>
      )}

      {/* Right-Side Slide-Over Drawer for Saved Resume Audits */}
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent
          variant="drawer"
          className="bg-[#08080A] border-[#1D1D24] flex flex-col gap-5"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white">
              <History className="h-4 w-4 text-[#FACC15]" />
              <span>Saved Resume Audits</span>
            </DialogTitle>
            <DialogDescription>
              Anonymized skill audits from this session (raw PDFs and personal
              details are never saved).
            </DialogDescription>
          </DialogHeader>

          {savedAudits.length === 0 ? (
            <div className="rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-6 text-center text-xs text-slate-400">
              No resume audits in this session yet. Upload a Resume PDF to see
              matched skills here.
            </div>
          ) : (
            <div className="divide-y divide-[#16161B] border-y border-[#16161B] overflow-y-auto">
              {savedAudits.map((entry) => {
                const isViewed = activeAuditId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleOpenSavedAudit(entry)}
                    className={cn(
                      "w-full py-3.5 px-2.5 text-left transition-colors rounded-md",
                      isViewed ? "bg-[#141418]" : "hover:bg-[#0C0C0F]"
                    )}
                  >
                    <div className="text-sm font-medium text-white truncate">
                      {entry.fileName}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {entry.analysis.suggestedSkills.length} suggested skills —{" "}
                      {new Date(entry.analyzedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
