import { motion } from "framer-motion";

interface FullScreenLoaderProps {
  open: boolean;
  title?: string;
  subtitle?: string;
}

/**
 * Full-screen kinetic loader for Assessment startup, JD analysis, and Resume analysis.
 */
export function FullScreenLoader({
  open,
  title = "Preparing workspace",
  subtitle = "Please wait a moment...",
}: FullScreenLoaderProps) {
  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050507]/95 backdrop-blur-sm px-6"
    >
      <div className="flex flex-col items-center gap-6 text-center max-w-sm">
        {/* Concentric kinetic rings */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <motion.span
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1.6, ease: "linear" }}
            className="absolute inset-0 rounded-full border-2 border-[#1D1D24] border-t-[#FACC15]"
          />
          <motion.span
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 2.4, ease: "linear" }}
            className="absolute inset-2.5 rounded-full border-2 border-[#1D1D24] border-b-[#FACC15]/70"
          />
          <motion.span
            animate={{ scale: [0.85, 1.1, 0.85], opacity: [0.6, 1, 0.6] }}
            transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
            className="h-3 w-3 rounded-sm bg-[#FACC15]"
          />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-semibold tracking-tight text-white">
            {title}
          </h2>
          <p className="text-xs leading-relaxed text-slate-400">{subtitle}</p>
        </div>

        {/* Animated progress rail */}
        <div className="h-1 w-48 overflow-hidden rounded-full bg-[#1D1D24]">
          <motion.div
            animate={{ x: ["-100%", "200%"] }}
            transition={{ repeat: Infinity, duration: 1.35, ease: "easeInOut" }}
            className="h-full w-1/2 rounded-full bg-[#FACC15]"
          />
        </div>
      </div>
    </div>
  );
}
