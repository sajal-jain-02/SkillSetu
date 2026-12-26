import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Clock } from "lucide-react";
import {
  formatDurationSeconds,
  type QuestionReviewDto,
} from "@/lib/assessment.api";
import { cn } from "@/lib/utils";

interface AssessmentScoreSummaryProps {
  scorePct: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  questions: QuestionReviewDto[];
  activeQuestionId: string | null;
  onSelectQuestion: (questionId: string) => void;
}

function SemicircleScoreGauge({
  scorePct,
  passed,
  correctCount,
  totalQuestions,
  durationSeconds,
}: Omit<
  AssessmentScoreSummaryProps,
  "questions" | "activeQuestionId" | "onSelectQuestion"
>) {
  const clamped = Math.min(100, Math.max(0, Math.round(scorePct)));
  const data = [
    { name: "Score", value: clamped },
    { name: "Remaining", value: 100 - clamped },
  ];

  const fillColor = passed ? "#10b981" : "#f43f5e";

  return (
    <div className="flex flex-col items-center justify-center space-y-2">
      <div className="relative w-56 h-32">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              cx="50%"
              cy="88%"
              startAngle={180}
              endAngle={0}
              innerRadius="72%"
              outerRadius="96%"
              stroke="none"
              isAnimationActive={false}
            >
              <Cell fill={fillColor} />
              <Cell fill="rgba(161, 161, 170, 0.2)" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            {clamped}%
          </span>
          <span
            className={
              passed
                ? "text-xs font-medium text-emerald-600 dark:text-emerald-400"
                : "text-xs font-medium text-rose-600 dark:text-rose-400"
            }
          >
            {passed ? "Passed (>= 75%)" : "Needs Review (< 75%)"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span>
          <strong className="text-foreground tabular-nums">{correctCount}</strong>{" "}
          / {totalQuestions} correct
        </span>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
          <Clock className="h-3.5 w-3.5" />
          {formatDurationSeconds(durationSeconds)}
        </span>
      </div>
    </div>
  );
}

function QuestionNumberGrid({
  questions,
  activeQuestionId,
  onSelectQuestion,
}: Pick<
  AssessmentScoreSummaryProps,
  "questions" | "activeQuestionId" | "onSelectQuestion"
>) {
  return (
    <div className="flex flex-col justify-center space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Question Breakdown</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-emerald-500" />
            Correct
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-rose-500" />
            Incorrect
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {questions.map((q, index) => {
          const isActive = activeQuestionId === q.questionId;
          return (
            <button
              key={q.questionId}
              type="button"
              onClick={() => onSelectQuestion(q.questionId)}
              title={`Question ${index + 1} — ${q.isCorrect ? "Correct" : "Incorrect"}`}
              className={cn(
                "h-9 w-9 rounded-md border text-xs font-semibold transition-[background-color,border-color,color] duration-150 flex items-center justify-center tabular-nums",
                q.isCorrect
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-400 hover:bg-rose-500/25",
                isActive &&
                  "ring-2 ring-foreground/40 ring-offset-1 ring-offset-background"
              )}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Click any number to jump to its question and explanation below.
      </p>
    </div>
  );
}

export function AssessmentScoreSummary({
  scorePct,
  passed,
  correctCount,
  totalQuestions,
  durationSeconds,
  questions,
  activeQuestionId,
  onSelectQuestion,
}: AssessmentScoreSummaryProps) {
  return (
    <section className="max-w-4xl mx-auto py-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <SemicircleScoreGauge
          scorePct={scorePct}
          passed={passed}
          correctCount={correctCount}
          totalQuestions={totalQuestions}
          durationSeconds={durationSeconds}
        />

        <div className="md:border-l md:border-border/60 md:pl-8">
          <QuestionNumberGrid
            questions={questions}
            activeQuestionId={activeQuestionId}
            onSelectQuestion={onSelectQuestion}
          />
        </div>
      </div>
    </section>
  );
}
