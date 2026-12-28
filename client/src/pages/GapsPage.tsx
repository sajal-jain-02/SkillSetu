import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchGaps, type GapListItemDto, type GapStatus } from "@/lib/gap.api";
import { Button } from "@/components/ui/button";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { GapRemediationWorkspace } from "@/components/gaps/GapRemediationWorkspace";
import { cn } from "@/lib/utils";

type FilterTab = "ALL" | GapStatus;

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "SUSPECTED", label: "Suspected" },
  { key: "LEARNING", label: "Ready for Retest" },
  { key: "CLEARED", label: "Cleared" },
];

export function GapsPage() {
  const { session, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = session?.access_token;
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const rawStatus = searchParams.get("status");
  const statusParam: FilterTab = FILTER_TABS.some((t) => t.key === rawStatus)
    ? (rawStatus as FilterTab)
    : "ALL";
  const initialGapId = searchParams.get("gapId");

  const [filter, setFilter] = useState<FilterTab>(statusParam);

  useEffect(() => {
    setFilter((prev) => (prev === statusParam ? prev : statusParam));
  }, [statusParam]);
  const [gaps, setGaps] = useState<GapListItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const prevFilterRef = useRef<FilterTab | null>(null);
  const loadKey = token ? `${user?.id ?? ""}:${filter}` : null;

  useEffect(() => {
    const currentToken = tokenRef.current;
    if (!currentToken || !loadKey) return;
    let active = true;

    const isInitialOrFilterChange =
      !hasLoadedRef.current || prevFilterRef.current !== filter;

    async function load(accessToken: string) {
      if (isInitialOrFilterChange) {
        setLoading(true);
      }
      setErrorMessage(null);
      try {
        const rows = await fetchGaps(
          accessToken,
          filter === "ALL" ? undefined : filter
        );
        if (active) {
          setGaps(rows);
          hasLoadedRef.current = true;
          prevFilterRef.current = filter;
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load competency gaps."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load(currentToken);
    return () => {
      active = false;
    };
  }, [loadKey, filter]);

  function handleSelectGapId(nextGapId: string | null) {
    const nextParams = new URLSearchParams(searchParams);
    if (nextGapId) {
      nextParams.set("gapId", nextGapId);
    } else {
      nextParams.delete("gapId");
    }
    setSearchParams(nextParams, { replace: false });
  }

  function handleTabChange(nextTab: FilterTab) {
    setFilter(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "ALL") {
      nextParams.delete("status");
    } else {
      nextParams.set("status", nextTab);
    }
    nextParams.delete("gapId");
    setSearchParams(nextParams, { replace: true });
  }

  function handleGapUpdated(updated: GapListItemDto) {
    setGaps((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Competency Gaps &amp; Remediation
          </h1>
          <p className="text-sm text-muted-foreground">
            Review study notes, confirm completion, and clear isolated 5-question
            mini-retests.
          </p>
        </div>

        {/* Matte segmented status filter */}
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-card/60 p-1 w-fit max-w-full">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                filter === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <FullScreenLoader
          open
          title="Loading competency gaps"
          subtitle="Fetching your topics and study progress..."
        />
      ) : errorMessage ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-600 dark:text-rose-400">
          {errorMessage}
        </div>
      ) : gaps.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/50 p-10 text-center space-y-3">
          <CheckCircle2 className="h-6 w-6 mx-auto text-emerald-500" />
          <h2 className="text-base font-medium text-foreground">
            No competency gaps in this view
          </h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {filter === "ALL"
              ? "Complete a randomized diagnostic assessment to identify any topic-level gaps."
              : "Switch tabs or take a new diagnostic assessment."}
          </p>
          <div className="pt-2">
            <Button asChild size="sm">
              <Link to="/assessments">
                Start Randomized Assessment
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <GapRemediationWorkspace
          gaps={gaps}
          initialGapId={initialGapId}
          mode="page"
          onGapUpdated={handleGapUpdated}
          onSelectGapId={handleSelectGapId}
        />
      )}
    </div>
  );
}
