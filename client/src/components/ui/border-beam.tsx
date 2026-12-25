import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface BorderBeamProps {
  className?: string;
  size?: number;
  duration?: number;
  borderWidth?: number;
  colorFrom?: string;
  colorTo?: string;
  radius?: number;
}

/**
 * Smooth traveling border beam using a GPU-accelerated conic sweep
 * inside a masked border ring (zero corner-snapping glitches).
 */
export function BorderBeam({
  className,
  duration = 7,
  borderWidth = 1.5,
  colorFrom = "#ffffff",
  colorTo = "#a1a1aa",
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      style={
        {
          "--beam-duration": `${duration}s`,
          padding: `${borderWidth}px`,
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        } as CSSProperties
      }
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <div
        style={
          {
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 275deg, ${colorTo} 315deg, ${colorFrom} 348deg, transparent 360deg)`,
          } as CSSProperties
        }
        className={cn(
          "animate-border-beam absolute left-1/2 top-1/2 aspect-square w-[220%] -translate-x-1/2 -translate-y-1/2",
          className
        )}
      />
    </div>
  );
}
