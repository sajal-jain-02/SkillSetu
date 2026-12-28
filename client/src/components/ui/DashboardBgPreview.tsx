import { useEffect, useMemo, useRef } from "react";

const COLS = 24;
const ROWS = 14;
const INTERACTION_RADIUS = 170;
const IDLE_BG = "#060608";
const ACTIVE_BG = "#111115";
const IDLE_BORDER = "rgba(34, 34, 42, 0.35)";
const ACTIVE_BORDER = "rgba(250, 204, 21, 0.18)";
const IDLE_TRANSFORM = "rotateX(0.00deg) rotateY(0.00deg)";

/**
 * Full-screen interactive 3D Cubes background (smaller tiles, offset past sidebar).
 * Tracks cursor via refs + requestAnimationFrame and updates DOM styles directly
 * so mousemove never triggers React re-renders across the 336 cube nodes.
 */
export function DashboardBgPreview() {
  const cubeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cursorRef = useRef<{ x: number; y: number } | null>(null);
  const viewportRef = useRef<{ vw: number; vh: number }>({
    vw: typeof window !== "undefined" ? window.innerWidth : 1440,
    vh: typeof window !== "undefined" ? window.innerHeight : 900,
  });
  const rafIdRef = useRef<number | null>(null);
  const dirtyIndicesRef = useRef<Set<number>>(new Set());

  const cubes = useMemo(() => {
    return Array.from({ length: ROWS * COLS }, (_, idx) => ({
      idx,
      row: Math.floor(idx / COLS),
      col: idx % COLS,
    }));
  }, []);

  useEffect(() => {
    function applyCubeTransforms() {
      rafIdRef.current = null;
      const cursor = cursorRef.current;
      const { vw, vh } = viewportRef.current;
      const sidebarOffset = vw >= 1024 ? 220 : 0;
      const areaWidth = Math.max(1, vw - sidebarOffset);

      if (!cursor) {
        for (const idx of dirtyIndicesRef.current) {
          const el = cubeRefs.current[idx];
          if (!el) continue;
          el.style.backgroundColor = IDLE_BG;
          el.style.borderColor = IDLE_BORDER;
          el.style.transform = IDLE_TRANSFORM;
        }
        dirtyIndicesRef.current.clear();
        return;
      }

      const nextDirty = new Set<number>();

      for (let idx = 0; idx < ROWS * COLS; idx++) {
        const el = cubeRefs.current[idx];
        if (!el) continue;

        const row = Math.floor(idx / COLS);
        const col = idx % COLS;
        const cx = sidebarOffset + ((col + 0.5) / COLS) * areaWidth;
        const cy = ((row + 0.5) / ROWS) * vh;

        const dx = cursor.x - cx;
        const dy = cursor.y - cy;
        const dist = Math.hypot(dx, dy);

        if (dist < INTERACTION_RADIUS) {
          const strength = 1 - dist / INTERACTION_RADIUS;
          const ry = (dx / INTERACTION_RADIUS) * 32 * strength;
          const rx = -(dy / INTERACTION_RADIUS) * 32 * strength;
          const active = strength > 0.25;

          el.style.backgroundColor = active ? ACTIVE_BG : IDLE_BG;
          el.style.borderColor = active ? ACTIVE_BORDER : IDLE_BORDER;
          el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
          nextDirty.add(idx);
        } else if (dirtyIndicesRef.current.has(idx)) {
          el.style.backgroundColor = IDLE_BG;
          el.style.borderColor = IDLE_BORDER;
          el.style.transform = IDLE_TRANSFORM;
        }
      }

      dirtyIndicesRef.current = nextDirty;
    }

    function scheduleFrame() {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(applyCubeTransforms);
    }

    function handleMove(e: MouseEvent) {
      cursorRef.current = { x: e.clientX, y: e.clientY };
      scheduleFrame();
    }

    function handleLeave() {
      cursorRef.current = null;
      scheduleFrame();
    }

    function handleResize() {
      viewportRef.current = {
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
      if (cursorRef.current !== null) {
        scheduleFrame();
      }
    }

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
      window.removeEventListener("resize", handleResize);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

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
      {cubes.map(({ idx, row, col }) => (
        <div
          key={`${row}-${col}`}
          ref={(el) => {
            cubeRefs.current[idx] = el;
          }}
          className="rounded border transition-transform duration-150 ease-out"
          style={{
            backgroundColor: IDLE_BG,
            borderColor: IDLE_BORDER,
            transform: IDLE_TRANSFORM,
          }}
        />
      ))}
    </div>
  );
}
