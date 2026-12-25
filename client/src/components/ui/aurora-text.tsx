import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AuroraTextProps {
  children: ReactNode;
  className?: string;
  colors?: string[];
  speed?: number;
}

const DEFAULT_DARK_COLORS = ["#ffff00", "#fef08a", "#facc15", "#ffff66", "#ffff00"];

/**
 * Flowing aurora gradient text adapted from Magic UI (`AuroraText`),
 * using warm yellow-gold in Dark Mode.
 */
export function AuroraText({
  children,
  className,
  colors,
  speed = 1,
}: AuroraTextProps) {
  const palette = colors ?? DEFAULT_DARK_COLORS;
  const durationSeconds = Math.max(2, 6 / speed);

  return (
    <span
      className={cn(
        "inline-block pb-1 leading-[1.35] bg-clip-text text-transparent animate-aurora-text",
        className
      )}
      style={{
        backgroundImage: `linear-gradient(120deg, ${palette.join(", ")})`,
        animationDuration: `${durationSeconds}s`,
      }}
    >
      {children}
    </span>
  );
}
