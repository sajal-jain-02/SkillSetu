import { useEffect, useState } from "react";
import { AlertCircle, Flag, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  REPORT_REASON_LABELS,
  fetchMyReports,
  type MyReportItemDto,
  type ReportStatus,
} from "@/lib/report.api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface MyReportsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_STYLE: Record<
  ReportStatus,
  { dotClass: string; textClass: string; label: string }
> = {
  OPEN: {
    dotClass: "bg-amber-400",
    textClass: "text-amber-300",
    label: "Open",
  },
  ACCEPTED: {
    dotClass: "bg-emerald-400",
    textClass: "text-emerald-300",
    label: "Accepted",
  },
  REJECTED: {
    dotClass: "bg-rose-400",
    textClass: "text-zinc-300",
    label: "Rejected",
  },
};

export function MyReportsDrawer({ open, onOpenChange }: MyReportsDrawerProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [loading, setLoading] = useState(false);
  const [reports, setReports] = useState<MyReportItemDto[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!open || !token) return;
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchMyReports(token)
      .then((items) => {
        if (active) setReports(items);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load reports."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, token, reloadNonce]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="drawer"
        className="bg-zinc-950 border-border flex flex-col gap-5"
      >
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-[#FACC15]" />
              <span>My Reports</span>
            </DialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setReloadNonce((n) => n + 1)}
              disabled={loading}
              className="h-7 px-2 text-xs"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loading && "animate-spin")}
              />
              Refresh
            </Button>
          </div>
          <DialogDescription>
            Questions you flagged during diagnostics or result reviews and their
            moderation status.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" />
            <span>Loading your reports...</span>
          </div>
        ) : errorMessage ? (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-xl border border-border bg-zinc-900/40 p-6 text-center space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              No reports submitted yet
            </p>
            <p className="text-xs text-muted-foreground">
              If you spot a questionable MCQ during an assessment or review, use
              Report Question to flag it.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => {
              const statusMeta = STATUS_STYLE[report.status];
              const topic = report.question?.topic;
              const breadcrumb = topic
                ? `${topic.skill?.name ?? "Skill"} / ${topic.name} (${topic.level})`
                : null;

              return (
                <article
                  key={report.id}
                  className="rounded-xl border border-border bg-zinc-900/45 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          statusMeta.dotClass
                        )}
                      />
                      <span className={statusMeta.textClass}>
                        {statusMeta.label}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(report.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="text-xs font-medium text-foreground">
                    {REPORT_REASON_LABELS[report.reason]}
                  </div>

                  {breadcrumb && (
                    <div className="text-[11px] font-mono text-muted-foreground">
                      {breadcrumb}
                    </div>
                  )}

                  {report.question?.text && (
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 rounded-md bg-muted/40 px-3 py-2">
                      {report.question.text}
                    </p>
                  )}

                  <p className="text-xs text-foreground/90 leading-relaxed">
                    {report.comment}
                  </p>

                  {report.adminNote && (
                    <div className="rounded-lg border border-border bg-zinc-950/70 px-3 py-2 text-xs space-y-0.5">
                      <div className="text-xs font-medium text-muted-foreground">
                        Admin Note
                      </div>
                      <p className="text-foreground/90 leading-relaxed">
                        {report.adminNote}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
