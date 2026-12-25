import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface TextFlipProps {
  phrases: string[];
  intervalMs?: number;
  className?: string;
  renderPhrase?: (phrase: string) => ReactNode;
}

/**
 * Smooth rotating phrase flip adapted from Wensity UI (`Text Word Flip`).
 */
export function TextFlip({
  phrases,
  intervalMs = 3200,
  className,
  renderPhrase,
}: TextFlipProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [phrases.length, intervalMs]);

  const current = phrases[index] ?? "";

  return (
    <span className={cn("inline-flex overflow-visible py-1 align-bottom", className)}>
      <AnimatePresence mode="wait">
        <motion.span
          key={current}
          initial={{ y: "30%", opacity: 0, filter: "blur(4px)" }}
          animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "-30%", opacity: 0, filter: "blur(4px)" }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="inline-block pb-1"
        >
          {renderPhrase ? renderPhrase(current) : current}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
