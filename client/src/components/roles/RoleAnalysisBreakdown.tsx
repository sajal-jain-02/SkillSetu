import type { ReactNode } from "react";

interface RoleAnalysisBreakdownProps {
  summaryLabel: string;
  summaryText: string;
  needsLabel: string;
  needs: string[];
  prepLabel: string;
  prepPlan: string[];
  unmatchedLabel: string;
  unmatchedKeywords: string[];
  skillsSection: ReactNode;
}

/**
 * Shared breakdown view reused across Job Description Analysis and Resume Analysis.
 */
export function RoleAnalysisBreakdown({
  summaryLabel,
  summaryText,
  needsLabel,
  needs,
  prepLabel,
  prepPlan,
  unmatchedLabel,
  unmatchedKeywords,
  skillsSection,
}: RoleAnalysisBreakdownProps) {
  return (
    <>
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-slate-400">{summaryLabel}</h3>
        <p className="text-sm leading-relaxed text-slate-200 max-w-4xl">
          {summaryText}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-slate-400">{needsLabel}</h3>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-200">
            {needs.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-slate-400">{prepLabel}</h3>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-200">
            {prepPlan.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-[#16161B]">
        {skillsSection}

        {unmatchedKeywords.length > 0 && (
          <div className="pt-2 space-y-1.5">
            <span className="text-xs text-slate-400">{unmatchedLabel}</span>
            <div className="flex flex-wrap gap-1.5">
              {unmatchedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-md border border-[#23232B] px-2.5 py-0.5 text-[11px] text-slate-400"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
