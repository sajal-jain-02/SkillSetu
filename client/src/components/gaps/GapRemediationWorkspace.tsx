import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { SKILL_LEVEL_LABELS } from "@/lib/assessment.api";
import type { GapListItemDto } from "@/lib/gap.api";
import { cn } from "@/lib/utils";
import {
  GapRemediationPane,
  GapStatusDot,
} from "@/components/gaps/GapRemediationPane";

interface GapRemediationWorkspaceProps {
  gaps: GapListItemDto[];
  initialGapId?: string | null;
  mode: "page" | "embedded";
  onGapUpdated: (updated: GapListItemDto) => void;
  onSelectGapId?: (gapId: string | null) => void;
}

export function GapRemediationWorkspace({
  gaps,
  initialGapId,
  mode,
  onGapUpdated,
  onSelectGapId,
}: GapRemediationWorkspaceProps) {
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialGapId && gaps.some((g) => g.id === initialGapId)) {
      return initialGapId;
    }
    return mode === "embedded" ? (gaps[0]?.id ?? null) : null;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (mode === "page") {
      if (initialGapId && gaps.some((g) => g.id === initialGapId)) {
        setSelectedId(initialGapId);
      } else if (initialGapId === null) {
        setSelectedId(null);
      }
      return;
    }

    if (initialGapId && gaps.some((g) => g.id === initialGapId)) {
      setSelectedId(initialGapId);
      return;
    }
    if (!selectedId || !gaps.some((g) => g.id === selectedId)) {
      setSelectedId(gaps[0]?.id ?? null);
    }
  }, [gaps, initialGapId, mode, selectedId]);

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function selectGap(gapId: string | null) {
    setSelectedId(gapId);
    setMenuOpen(false);
    onSelectGapId?.(gapId);
  }

  // On /gaps page, show all gaps as a spacious hairline-divided list first until user clicks one
  if (mode === "page" && !selectedId) {
    return (
      <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
        {gaps.map((gap, index) => (
          <button
            key={gap.id}
            type="button"
            onClick={() => selectGap(gap.id)}
            className="group w-full py-5 px-3 text-left transition-colors hover:bg-white/[0.03] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex items-start gap-4">
              <span className="font-mono text-sm text-slate-400 pt-0.5 w-6 shrink-0">
                {index + 1}.
              </span>
              <div className="min-w-0 space-y-1">
                <h2 className="text-base font-semibold leading-snug text-white group-hover:text-[#FACC15] transition-colors">
                  {gap.topicName}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span>
                    {gap.skillName} • {SKILL_LEVEL_LABELS[gap.level]}
                  </span>
                  <GapStatusDot status={gap.status} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-5 pl-10 sm:pl-0 shrink-0 text-xs">
              <span className="font-mono text-slate-400">
                {gap.retestCount} retests
                {gap.attempts > 0 ? ` • ${gap.attempts} failed` : ""}
              </span>
              <span className="font-medium text-[#FACC15] group-hover:underline">
                Open study &amp; retest
              </span>
            </div>
          </button>
        ))}
      </div>
    );
  }

  const activeIndex = Math.max(
    0,
    gaps.findIndex((g) => g.id === selectedId)
  );
  const activeGap = gaps[activeIndex] ?? null;

  if (!activeGap) {
    return null;
  }

  function handlePrev() {
    if (gaps.length <= 1) return;
    const prevIdx = (activeIndex - 1 + gaps.length) % gaps.length;
    selectGap(gaps[prevIdx].id);
  }

  function handleNext() {
    if (gaps.length <= 1) return;
    const nextIdx = (activeIndex + 1) % gaps.length;
    selectGap(gaps[nextIdx].id);
  }

  function focusOption(index: number) {
    window.requestAnimationFrame(() => {
      optionRefs.current[index]?.focus();
    });
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (gaps.length <= 1) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!menuOpen) {
        setMenuOpen(true);
        focusOption(activeIndex);
      } else {
        focusOption((activeIndex + 1) % gaps.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!menuOpen) {
        setMenuOpen(true);
        focusOption(activeIndex);
      } else {
        focusOption((activeIndex - 1 + gaps.length) % gaps.length);
      }
    } else if (e.key === "Escape" && menuOpen) {
      e.preventDefault();
      setMenuOpen(false);
    }
  }

  function handleListboxKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (gaps.length <= 1) return;
    const currentFocused = optionRefs.current.findIndex(
      (el) => el === document.activeElement
    );
    const baseIndex = currentFocused >= 0 ? currentFocused : activeIndex;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      optionRefs.current[(baseIndex + 1) % gaps.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      optionRefs.current[(baseIndex - 1 + gaps.length) % gaps.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      optionRefs.current[gaps.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMenuOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div className={cn("space-y-6", mode === "embedded" && "pt-2")}>
      {/* Bigger 1-Line Topic Bar (Back to List + Dropdown + Prev/Next Stepper — Zero Horizontal Scroll) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.08] py-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
          {mode === "page" && (
            <button
              type="button"
              onClick={() => selectGap(null)}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-[#FACC15]/60 hover:text-white shrink-0"
            >
              <ArrowLeft className="h-4 w-4 text-[#FACC15]" />
              <span>All Gaps</span>
            </button>
          )}

          <div ref={dropdownRef} className="relative min-w-0 flex-1 max-w-2xl">
            <button
              ref={triggerRef}
              type="button"
              disabled={gaps.length <= 1}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              onClick={() => {
                setMenuOpen((prev) => {
                  const next = !prev;
                  if (next) focusOption(activeIndex);
                  return next;
                });
              }}
              onKeyDown={handleTriggerKeyDown}
              className={cn(
                "w-full min-h-11 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors",
                gaps.length > 1
                  ? "border-white/[0.1] bg-white/[0.04] hover:border-[#FACC15]/55 hover:bg-white/[0.06] cursor-pointer"
                  : "border-white/[0.08] bg-white/[0.02] cursor-default"
              )}
            >
              <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-white truncate">
                  {activeGap.topicName}
                </span>
                <span className="text-xs text-slate-400">
                  {activeGap.skillName} • {SKILL_LEVEL_LABELS[activeGap.level]}
                </span>
                <GapStatusDot status={activeGap.status} />
              </div>

              {gaps.length > 1 && (
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150",
                    menuOpen && "rotate-180 text-[#FACC15]"
                  )}
                />
              )}
            </button>

            {menuOpen && gaps.length > 1 && (
              <div
                role="listbox"
                aria-label="Select competency gap topic"
                onKeyDown={handleListboxKeyDown}
                className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-2 shadow-2xl space-y-1"
              >
                {gaps.map((gap, index) => {
                  const isSelected = gap.id === activeGap.id;
                  return (
                    <button
                      key={gap.id}
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      role="option"
                      aria-selected={isSelected}
                      type="button"
                      onClick={() => {
                        selectGap(gap.id);
                        triggerRef.current?.focus();
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FACC15]",
                        isSelected
                          ? "bg-[#FACC15]/10 text-[#FACC15]"
                          : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                      )}
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-400 w-5 shrink-0">
                          {index + 1}.
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {gap.topicName}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {gap.skillName} • {SKILL_LEVEL_LABELS[gap.level]}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <GapStatusDot status={gap.status} />
                        {isSelected && (
                          <Check className="h-4 w-4 text-[#FACC15]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {gaps.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous topic"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-colors hover:border-[#FACC15]/55 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="px-2 font-mono text-sm text-slate-300 tabular-nums">
              {activeIndex + 1} / {gaps.length}
            </span>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next topic"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-colors hover:border-[#FACC15]/55 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Full-width remediation notes, videos & study confirmation directly on open background */}
      <div className="w-full">
        <GapRemediationPane gap={activeGap} onGapUpdated={onGapUpdated} />
      </div>
    </div>
  );
}
