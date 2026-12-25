import { useRef } from "react";
import { motion, useAnimationFrame, useMotionValue } from "framer-motion";
import {
  Boxes,
  Braces,
  Cloud,
  Cpu,
  Database,
  Globe,
  Layers,
  Lock,
  Server,
  ShieldCheck,
  Smartphone,
  Terminal,
} from "lucide-react";

const SKILL_ITEMS = [
  { label: "JavaScript & TypeScript", icon: Braces },
  { label: "React.js", icon: Layers },
  { label: "Next.js SSR", icon: Globe },
  { label: "Flutter & Dart", icon: Smartphone },
  { label: "Node.js & Express", icon: Server },
  { label: "Python & FastAPI", icon: Cpu },
  { label: "Java & Spring Boot", icon: ShieldCheck },
  { label: "Go / Golang", icon: Terminal },
  { label: "Rust", icon: Cpu },
  { label: "PostgreSQL & SQL", icon: Database },
  { label: "Redis & Caching", icon: Database },
  { label: "Docker & Kubernetes", icon: Boxes },
  { label: "AWS Infrastructure", icon: Cloud },
  { label: "Web Security & OWASP", icon: Lock },
  { label: "System Design", icon: Boxes },
] as const;

/**
 * Continuous Logo Loop placed between Hero (1st section) and the rest of the landing page.
 * Runs continuously without stopping on hover.
 */
export function LogoLoop() {
  const trackRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);

  useAnimationFrame((_, delta) => {
    if (!trackRef.current) return;
    const halfWidth = trackRef.current.scrollWidth / 2;
    if (halfWidth <= 0) return;
    const next = x.get() - (delta / 1000) * 48;
    x.set(next <= -halfWidth ? next + halfWidth : next);
  });

  const doubled = [...SKILL_ITEMS, ...SKILL_ITEMS];

  return (
    <section
      aria-label="Covered engineering domains"
      className="border-b border-[#16161B] bg-[#08080A] py-5"
    >
      <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        <motion.div ref={trackRef} style={{ x }} className="flex w-max gap-6 px-4">
          {doubled.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={`${item.label}-${idx}`}
                className="flex items-center gap-2.5 rounded-lg border border-[#1D1D24] bg-[#0C0C0F] px-4 py-2 text-xs font-medium text-slate-300 shrink-0"
              >
                <Icon className="h-3.5 w-3.5 text-[#FACC15]" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
