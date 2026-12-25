import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardPerformancePointDto } from "@/lib/dashboard.api";
import { cn } from "@/lib/utils";

interface PerformanceChartProps {
  history: DashboardPerformancePointDto[];
  compact?: boolean;
}

export function PerformanceChart({
  history,
  compact = false,
}: PerformanceChartProps) {
  return (
    <section
      className={cn(
        "relative rounded-xl border border-[#1D1D24] bg-[#0C0C0F] p-5 flex flex-col justify-between h-full",
        compact ? "space-y-3" : "space-y-4"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold tracking-tight text-white">
            Performance Over Time
          </h2>
          <p className="text-xs text-zinc-400">
            Score trajectory across completed diagnostics and mini-retests.
          </p>
        </div>
        <span className="rounded-md border border-[#23232B] bg-[#131317] px-2.5 py-1 text-[11px] font-mono tabular-nums text-[#10B981]">
          Pass target: 75%
        </span>
      </div>

      {history.length === 0 ? (
        <div className="relative z-10 flex h-52 items-center justify-center rounded-lg border border-[#23232B] bg-[#131317]/70 px-4 text-center text-xs text-zinc-400">
          Complete your first diagnostic assessment to plot your score
          trajectory.
        </div>
      ) : (
        <div className={cn("relative z-10 w-full", compact ? "h-52" : "h-60")}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={history}
              margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FACC15" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#FACC15" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#1D1D24"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "#A1A1AA", fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tick={{ fill: "#A1A1AA", fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={false}
                unit="%"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0C0C0F",
                  borderColor: "#1D1D24",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                  color: "#F4F4F5",
                }}
                formatter={(value: number) => [`${value}%`, "Score"]}
              />
              <ReferenceLine
                y={75}
                stroke="#10B981"
                strokeDasharray="4 4"
                strokeOpacity={0.85}
              />
              <Area
                type="monotone"
                dataKey="scorePct"
                stroke="#FACC15"
                strokeWidth={2}
                fill="url(#scoreFill)"
                dot={{ r: 3, fill: "#FACC15", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "#FACC15" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
