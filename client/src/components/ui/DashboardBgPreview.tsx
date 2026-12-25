import { useEffect, useMemo, useState } from "react";

const COLS = 24;
const ROWS = 14;

/**
 * Full-screen interactive 3D Cubes background (smaller tiles, offset past sidebar).
 * Uses a passive window pointer listener so Dashboard cards remain 100% clickable.
 */
export function DashboardBgPreview() {
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    function handleMove(e: MouseEvent) {
      setCursor({ x: e.clientX, y: e.clientY });
    }
    function handleLeave() {
      setCursor(null);
    }
    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mouseleave", handleLeave);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseleave", handleLeave);
    };
  }, []);

  const cubes = useMemo(() => {
    return Array.from({ length: ROWS * COLS }, (_, idx) => ({
      row: Math.floor(idx / COLS),
      col: idx % COLS,
    }));
  }, []);

  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const sidebarOffset = vw >= 1024 ? 220 : 0;
  const areaWidth = Math.max(1, vw - sidebarOffset);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 lg:left-[220px] z-0 grid overflow-hidden p-2 gap-1.5 opacity-40"
      style={{
        gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
        perspective: "900px",
      }}
    >
      {cubes.map(({ row, col }) => {
        const cx = sidebarOffset + ((col + 0.5) / COLS) * areaWidth;
        const cy = ((row + 0.5) / ROWS) * vh;
        let rx = 0;
        let ry = 0;
        let active = false;

        if (cursor) {
          const dx = cursor.x - cx;
          const dy = cursor.y - cy;
          const dist = Math.hypot(dx, dy);
          const radius = 170;
          if (dist < radius) {
            const strength = 1 - dist / radius;
            ry = (dx / radius) * 32 * strength;
            rx = -(dy / radius) * 32 * strength;
            active = strength > 0.25;
          }
        }

        return (
          <div
            key={`${row}-${col}`}
            className="rounded border transition-transform duration-150 ease-out"
            style={{
              backgroundColor: active ? "#111115" : "#060608",
              borderColor: active
                ? "rgba(250, 204, 21, 0.18)"
                : "rgba(34, 34, 42, 0.35)",
              transform: `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`,
            }}
          />
        );
      })}
    </div>
  );
}
