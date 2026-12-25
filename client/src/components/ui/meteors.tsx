import { useMemo, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface MeteorsProps {
  number?: number;
  angle?: number;
  className?: string;
}

/**
 * Animated meteor shower adapted from Magic UI (`Meteors`),
 * using reddish-maroon trails on Cream Day Mode and warm yellowish-gold trails on Dark Night Mode.
 */
export function Meteors({
  number = 18,
  angle = 140,
  className,
}: MeteorsProps) {
  const styles = useMemo<CSSProperties[]>(() => {
    return Array.from({ length: number }, (_, idx) => {
      const leftPct = Math.round(15 + ((idx * 37 + 11) % 95));
      const topPct = Math.round(-12 + ((idx * 19) % 35));
      // Negative delay starts meteors smoothly mid-flight with zero initial pop-in
      const delay = (-((idx * 1.17) % 7)).toFixed(2);
      const duration = (5.5 + ((idx * 1.13) % 4.5)).toFixed(2);
      return {
        "--meteor-angle": `${angle}deg`,
        top: `${topPct}%`,
        left: `${leftPct}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      } as CSSProperties;
    });
  }, [number, angle]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 overflow-hidden",
        className
      )}
    >
      {styles.map((style, idx) => (
        <span
          key={idx}
          style={style}
          className={cn(
            "animate-meteor opacity-0 absolute h-1 w-1 rounded-full will-change-transform",
            "bg-rose-900/90 shadow-[0_0_4px_1px_rgba(136,19,55,0.25)]",
            "dark:h-[4.5px] dark:w-[4.5px] dark:bg-white/90 dark:shadow-[0_0_8px_1px_rgba(255,255,255,0.28)]",
            "before:content-[''] before:absolute before:top-1/2 before:right-full before:-translate-y-1/2",
            "before:h-[1.5px] before:w-[80px] before:bg-gradient-to-l before:from-rose-900/65 before:to-transparent",
            "dark:before:h-[2px] dark:before:w-[95px] dark:before:from-white/75 dark:before:to-transparent"
          )}
        />
      ))}
    </div>
  );
}
