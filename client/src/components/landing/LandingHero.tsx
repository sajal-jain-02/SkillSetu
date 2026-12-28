import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AuroraText } from "@/components/ui/aurora-text";
import { TextFlip } from "@/components/ui/text-flip";
import { GradientASCII } from "@/components/landing/GradientASCII";

interface LandingHeroProps {
  isAuthenticated: boolean;
}

const FLIP_OUTCOMES = [
  "pinpoint weak topics.",
  "verify technical skills.",
  "close skill gaps.",
];

export function LandingHero({ isAuthenticated }: LandingHeroProps) {
  return (
    <section
      id="top"
      className="relative -mt-[72px] overflow-hidden border-b border-[#16161B] bg-[#050507] pt-[72px]"
    >
      <div className="pointer-events-none absolute inset-0 z-0 opacity-90">
        <GradientASCII
          colors={["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"]}
          shape="horizon"
          characters=" 01"
          cellSize={17}
          density={0.72}
          gradientOpacity={0.75}
          glyphOpacity={0.9}
          glow={0.36}
          depthOfField={0.49}
          scale={0.95}
          speed={0.8}
          scrambleRadius={0.08}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[76vh] max-w-5xl flex-col items-center justify-center px-6 py-20 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 1.07 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.12] tracking-tight text-white">
            <span className="block">SkillSetu helps you</span>
            <span className="block mt-1">
              <TextFlip
                phrases={FLIP_OUTCOMES}
                className="whitespace-normal sm:whitespace-nowrap py-0"
                renderPhrase={(phrase) => (
                  <AuroraText className="font-bold pb-0 leading-tight">
                    {phrase}
                  </AuroraText>
                )}
              />
            </span>
          </h1>

          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Bridge the gap between what you know and what your target role
            demands by finding weak technical areas and mastering them step by
            step.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center rounded-lg bg-[#FACC15] px-7 py-3.5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="inline-flex items-center rounded-lg bg-[#FACC15] px-7 py-3.5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
                >
                  Start Diagnostic
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-lg border border-[#1D1D24] bg-[#0C0C0F]/90 px-6 py-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-[#FACC15] hover:text-white"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
