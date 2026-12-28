import { useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchAdminAnalytics,
  type AdminAnalyticsDto,
} from "@/lib/admin.api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminOverviewTabProps {
  refreshSignal?: number;
}

export function AdminOverviewTab({ refreshSignal = 0 }: AdminOverviewTabProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminAnalyticsDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localReload, setLocalReload] = useState(0);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchAdminAnalytics(token)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load analytics."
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

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-zinc-950/70 p-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        <span>Loading platform intelligence...</span>
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
          <span>{errorMessage ?? "Analytics unavailable."}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setLocalReload((n) => n + 1)}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  const maxHeatmapGaps = Math.max(
    1,
    ...data.gapHeatmap.map((item) => item.activeGaps)
  );

  const kpis = [
    {
      label: "Total Users",
      value: data.totalUsers,
      dotClass: "bg-zinc-400",
    },
    {
      label: "Assessments",
      value: data.totalAssessments,
      dotClass: "bg-emerald-400",
    },
    {
      label: "Active / Verified MCQs",
      value: data.activeQuestions,
      dotClass: "bg-emerald-400",
    },
    {
      label: "Needs Review",
      value: data.needsReviewQuestions,
      dotClass:
        data.needsReviewQuestions > 0 ? "bg-amber-400" : "bg-zinc-500",
    },
    {
      label: "Hidden",
      value: data.hiddenQuestions,
      dotClass: data.hiddenQuestions > 0 ? "bg-rose-400" : "bg-zinc-500",
    },
    {
      label: "Draft / Retired",
      value: `${data.draftQuestions} / ${data.retiredQuestions}`,
      dotClass: "bg-zinc-500",
    },
    {
      label: "Open Reports",
      value: data.openReports,
      dotClass: data.openReports > 0 ? "bg-amber-400" : "bg-emerald-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Macro KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-border bg-zinc-950/80 px-4 py-3.5 space-y-1.5"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className={cn("h-1.5 w-1.5 rounded-full", kpi.dotClass)} />
              <span className="truncate">{kpi.label}</span>
            </div>
            <div className="text-lg font-semibold font-mono tracking-tight text-foreground">
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Split Intelligence Workspace: AiLog Telemetry (Left) + Top 10 Gap Heatmap (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* AiLog Provider Telemetry */}
        <section className="lg:col-span-2 rounded-xl border border-border bg-zinc-950/80 p-5 space-y-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              AI Orchestrator Telemetry
            </h2>
            <p className="text-xs text-muted-foreground">
              Provider call reliability and average latency from AiLog.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-zinc-900/50 p-3 space-y-1">
              <div className="text-[11px] text-muted-foreground">Total Calls</div>
              <div className="text-base font-mono font-semibold text-foreground">
                {data.aiStats.totalCalls}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-zinc-900/50 p-3 space-y-1">
              <div className="text-[11px] text-muted-foreground">
                Avg Latency
              </div>
              <div className="text-base font-mono font-semibold text-foreground">
                {data.aiStats.avgLatencyMs} ms
              </div>
            </div>
            <div className="rounded-lg border border-border bg-zinc-900/50 p-3 space-y-1">
              <div className="text-[11px] text-muted-foreground">
                Succeeded
              </div>
              <div className="text-base font-mono font-semibold text-emerald-500 dark:text-emerald-300">
                {data.aiStats.successCalls}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-zinc-900/50 p-3 space-y-1">
              <div className="text-[11px] text-muted-foreground">
                Failed
              </div>
              <div className="text-base font-mono font-semibold text-rose-500 dark:text-rose-300">
                {data.aiStats.failedCalls}
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-3 space-y-2">
            <div className="text-xs font-medium text-muted-foreground">
              By Provider
            </div>
            {data.aiStats.byProvider.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No AI provider calls recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-left">
                      <th className="py-1.5 font-medium">Provider</th>
                      <th className="py-1.5 font-medium text-right">Total</th>
                      <th className="py-1.5 font-medium text-right">OK</th>
                      <th className="py-1.5 font-medium text-right">Fail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono">
                    {data.aiStats.byProvider.map((row) => (
                      <tr key={row.provider}>
                        <td className="py-2 font-sans font-medium text-foreground capitalize">
                          {row.provider}
                        </td>
                        <td className="py-2 text-right text-foreground">
                          {row.total}
                        </td>
                        <td className="py-2 text-right text-emerald-400">
                          {row.success}
                        </td>
                        <td className="py-2 text-right text-rose-400">
                          {row.failed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Top 10 Competency Gap Heatmap */}
        <section className="lg:col-span-3 rounded-xl border border-border bg-zinc-950/80 p-5 space-y-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              Top 10 Competency Gap Heatmap
            </h2>
            <p className="text-xs text-muted-foreground">
              Topics with the highest active learner gaps across the platform.
            </p>
          </div>

          {data.gapHeatmap.length === 0 ? (
            <div className="rounded-lg border border-border bg-zinc-900/40 p-6 text-center text-xs text-muted-foreground">
              No competency gaps recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {data.gapHeatmap.map((item) => {
                const ratio = Math.round(
                  (item.activeGaps / maxHeatmapGaps) * 100
                );
                const highIntensity = ratio >= 70;

                return (
                  <div
                    key={item.topicId}
                    className="rounded-lg border border-border bg-zinc-900/40 px-3.5 py-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {item.skillName}
                        </span>
                        <span className="text-muted-foreground"> / </span>
                        <span className="text-foreground/90">
                          {item.topicName}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                          {item.level}
                        </span>
                      </div>

                      <div className="font-mono text-[11px] text-muted-foreground shrink-0">
                        <span className="text-foreground font-semibold">
                          {item.activeGaps}
                        </span>{" "}
                        active / {item.totalGaps} total
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-200",
                          highIntensity ? "bg-amber-400" : "bg-emerald-500"
                        )}
                        style={{ width: `${Math.max(4, ratio)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
