import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_IN_ONE_MAX_SKILLS,
  SKILL_LEVEL_LABELS,
} from "@/lib/assessment.api";
import { PublicNavbar } from "@/components/landing/PublicNavbar";
import { LandingHero } from "@/components/landing/LandingHero";
import { LogoLoop } from "@/components/landing/LogoLoop";
import { cn } from "@/lib/utils";

const GLASS_SURFACE =
  "border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.02]";

const THREE_STEPS = [
  {
    number: "1",
    title: "Take a quiz",
    sentence:
      "Pick skills manually, from a job description, or from a resume PDF to answer randomized questions.",
    circleClass: "border-[#FACC15]/60 bg-[#FACC15]/10 text-[#FACC15]",
  },
  {
    number: "2",
    title: "Study your gaps",
    sentence:
      "Any topic scoring below 75% opens with explanations, reading notes, and tutorial videos.",
    circleClass: "border-[#FB923C]/60 bg-[#FB923C]/10 text-[#FB923C]",
  },
  {
    number: "3",
    title: "Retest",
    sentence:
      "Confirm you finished reviewing the notes and clear a focused 5-question topic retest.",
    circleClass: "border-[#34D399]/60 bg-[#34D399]/10 text-[#34D399]",
  },
] as const;

interface TimelineItem {
  title: string;
  sentence: string;
  preview: ReactNode;
}

const TIMELINE_STEPS: TimelineItem[] = [
  {
    title: "Choose skills",
    sentence:
      "Select skills from the catalog or extract them from a job description or uploaded PDF resume.",
    preview: (
      <div className="flex flex-wrap gap-2">
        <span className="rounded-md border border-[#FACC15]/40 bg-[#FACC15]/10 px-2.5 py-1 text-xs font-medium text-[#FACC15]">
          JavaScript • Intermediate
        </span>
        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300">
          PostgreSQL • Beginner
        </span>
      </div>
    ),
  },
  {
    title: "Take quiz",
    sentence:
      "Answer randomized questions one per screen with progress and elapsed time tracked.",
    preview: (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>Question 4 of 8</span>
          <span className="font-mono text-[#FACC15]">Pass: 75%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full w-1/2 rounded-full bg-[#FACC15]" />
        </div>
      </div>
    ),
  },
  {
    title: "See gaps",
    sentence:
      "Missed topics are flagged automatically so you know exactly which concepts need work.",
    preview: (
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-white">Functions &amp; Closures</span>
        <span className="font-medium text-[#FB923C]">Below 75% • Weak</span>
      </div>
    ),
  },
  {
    title: "Study notes & videos",
    sentence:
      "Review structured notes and embedded video walkthroughs, then confirm study completion.",
    preview: (
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">Notes + Tutorial Videos</span>
        <span className="font-medium text-[#34D399]">Notes confirmed</span>
      </div>
    ),
  },
  {
    title: "Mini-retest",
    sentence:
      "Pass a strict 5-question topic retest at 75% or above to mark that competency gap cleared.",
    preview: (
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">5 targeted questions</span>
        <span className="font-semibold text-[#34D399]">80% • Verified</span>
      </div>
    ),
  },
];

const FAQ_ITEMS = [
  {
    question: "What skill levels are available?",
    answer: `Every skill supports three levels: ${SKILL_LEVEL_LABELS.BEGINNER}, ${SKILL_LEVEL_LABELS.INTERMEDIATE}, and ${SKILL_LEVEL_LABELS.ADVANCED}.`,
  },
  {
    question: "How long is each quiz?",
    answer: `Single-skill assessments include 2 randomized questions per topic. Multi-skill assessments include 6 questions per skill across up to ${ALL_IN_ONE_MAX_SKILLS} skills. Topic mini-retests always contain 5 questions.`,
  },
  {
    question: "What score is required to pass?",
    answer:
      "Both full assessments and topic mini-retests require at least 75% to pass and clear that level or gap.",
  },
  {
    question: "How is resume privacy handled?",
    answer:
      "Uploaded PDFs (up to 5 MB) are processed in memory. Personal details such as emails, phone numbers, URLs, and addresses are stripped before skill extraction, the file is discarded immediately, and resume text is never logged or stored.",
  },
] as const;

export function EntryPage() {
  const { session, loading } = useAuth();
  const isAuthenticated = !loading && Boolean(session);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#07070A] text-slate-100">
      <PublicNavbar />

      <main className="bg-[#07070A]">
        {/* Untouched Hero + Logo Loop */}
        <LandingHero isAuthenticated={isAuthenticated} />
        <LogoLoop />

        {/* Section 1: 3 Steps + How Your Score Is Used */}
        <section
          id="steps"
          className="scroll-mt-28 py-24"
        >
          <div className="mx-auto max-w-5xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl text-center">
              Three steps from diagnostic to clarity
            </h2>

            {/* 3 Large Numbered Circles Connected by One Horizontal Line (No Boxes) */}
            <div className="relative mt-14">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[16.666%] right-[16.666%] top-9 hidden h-px bg-white/[0.12] md:block"
              />

              <div className="grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
                {THREE_STEPS.map((step) => (
                  <div
                    key={step.number}
                    className="relative flex flex-col items-center text-center"
                  >
                    <div
                      className={cn(
                        "relative z-10 flex h-[72px] w-[72px] items-center justify-center rounded-full border-2 bg-[#07070A] text-xl font-bold font-mono",
                        step.circleClass
                      )}
                    >
                      {step.number}
                    </div>
                    <h3 className="mt-5 text-base font-semibold text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300">
                      {step.sentence}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Skill Verification Loop: "How your score is used" (No heavy outer card) */}
            <div className="mt-24">
              <h3 className="text-center text-xl font-semibold tracking-tight text-white sm:text-2xl">
                How your score is used
              </h3>

              {/* Desktop Horizontal Flow */}
              <div className="mt-12 hidden md:flex items-center justify-center">
                {/* Pick skills */}
                <div
                  className={cn(
                    "min-w-[144px] rounded-2xl px-6 py-4 text-center",
                    GLASS_SURFACE
                  )}
                >
                  <div className="text-sm font-semibold text-white">
                    Pick skills
                  </div>
                </div>

                <div className="h-px w-10 bg-white/20" />

                {/* Quiz */}
                <div
                  className={cn(
                    "min-w-[132px] rounded-2xl px-6 py-4 text-center",
                    GLASS_SURFACE
                  )}
                >
                  <div className="text-sm font-semibold text-white">Quiz</div>
                </div>

                <div className="h-px w-10 bg-white/20" />

                {/* Score */}
                <div className="min-w-[132px] rounded-2xl border border-[#FACC15]/45 bg-[#FACC15]/[0.07] px-6 py-4 text-center">
                  <div className="text-sm font-semibold text-[#FACC15]">
                    Score
                  </div>
                </div>

                {/* Branching SVG Thin Connectors to Two Outcome Nodes */}
                <svg
                  width="84"
                  height="112"
                  viewBox="0 0 84 112"
                  className="shrink-0"
                  aria-hidden="true"
                >
                  <path
                    d="M 0 56 H 38 V 24 H 84"
                    fill="none"
                    stroke="#34D399"
                    strokeOpacity="0.6"
                    strokeWidth="1.25"
                  />
                  <path
                    d="M 0 56 H 38 V 88 H 84"
                    fill="none"
                    stroke="#FB923C"
                    strokeOpacity="0.6"
                    strokeWidth="1.25"
                  />
                </svg>

                {/* Two Outcome Nodes */}
                <div className="flex flex-col gap-5">
                  <div className="flex items-center gap-3 rounded-2xl border border-[#34D399]/40 bg-[#34D399]/[0.06] px-6 py-3.5">
                    <span className="font-mono text-xs font-medium text-[#34D399]">
                      75%+
                    </span>
                    <span className="text-sm font-semibold text-white">
                      Verified
                    </span>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl border border-[#FB923C]/40 bg-[#FB923C]/[0.06] px-6 py-3.5">
                    <span className="font-mono text-xs font-medium text-[#FB923C]">
                      &lt;75%
                    </span>
                    <span className="text-sm font-semibold text-white">
                      Study &rarr; Retest
                    </span>
                  </div>
                </div>
              </div>

              {/* Mobile One-Column Flow */}
              <div className="mt-8 flex flex-col items-center gap-2.5 md:hidden">
                <div
                  className={cn(
                    "w-full max-w-xs rounded-xl px-5 py-3.5 text-center text-sm font-semibold text-white",
                    GLASS_SURFACE
                  )}
                >
                  Pick skills
                </div>
                <div className="h-5 w-px bg-white/20" />
                <div
                  className={cn(
                    "w-full max-w-xs rounded-xl px-5 py-3.5 text-center text-sm font-semibold text-white",
                    GLASS_SURFACE
                  )}
                >
                  Quiz
                </div>
                <div className="h-5 w-px bg-white/20" />
                <div className="w-full max-w-xs rounded-xl border border-[#FACC15]/45 bg-[#FACC15]/[0.07] px-5 py-3.5 text-center text-sm font-semibold text-[#FACC15]">
                  Score
                </div>
                <div className="h-4 w-px bg-white/20" />
                <div className="w-full max-w-xs space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#34D399]/40 bg-[#34D399]/[0.06] px-5 py-3.5 text-sm">
                    <span className="font-mono text-xs text-[#34D399]">
                      75%+
                    </span>
                    <span className="font-semibold text-white">Verified</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#FB923C]/40 bg-[#FB923C]/[0.06] px-5 py-3.5 text-sm">
                    <span className="font-mono text-xs text-[#FB923C]">
                      &lt;75%
                    </span>
                    <span className="font-semibold text-white">
                      Study &rarr; Retest
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: How It Works (Vertical Alternating Left/Right Timeline) */}
        <section
          id="how-it-works"
          className="scroll-mt-28 border-t border-white/[0.06] py-24"
        >
          <div className="mx-auto max-w-5xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl md:text-center">
              How It Works
            </h2>

            <div className="relative mt-14">
              {/* Mobile Vertical Spine */}
              <div
                aria-hidden="true"
                className="absolute bottom-0 left-2.5 top-2 w-px bg-white/[0.1] md:hidden"
              />
              {/* Desktop Centered Vertical Spine */}
              <div
                aria-hidden="true"
                className="absolute bottom-0 left-1/2 top-2 hidden w-px -translate-x-1/2 bg-white/[0.1] md:block"
              />

              <ol className="space-y-12 md:space-y-16">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isEven = idx % 2 === 0;
                  return (
                    <li
                      key={step.title}
                      className="relative grid grid-cols-1 gap-4 pl-10 md:grid-cols-2 md:gap-12 md:pl-0 md:items-center"
                    >
                      {/* Timeline Node Marker */}
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#FACC15]/60 bg-[#07070A] text-[10px] font-mono text-[#FACC15] md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2"
                      >
                        {idx + 1}
                      </span>

                      {/* Text Block (Left on even rows, Right on odd rows) */}
                      <div
                        className={cn(
                          "space-y-1.5",
                          isEven
                            ? "md:pr-8 md:text-right md:order-1"
                            : "md:pl-8 md:text-left md:order-2"
                        )}
                      >
                        <h3 className="text-base font-semibold text-white">
                          {step.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-slate-300">
                          {step.sentence}
                        </p>
                      </div>

                      {/* Small Glass UI Preview (Alternating opposite side) */}
                      <div
                        className={cn(
                          isEven ? "md:pl-8 md:order-2" : "md:pr-8 md:order-1"
                        )}
                      >
                        <div
                          className={cn(
                            "rounded-xl px-4 py-3.5",
                            GLASS_SURFACE
                          )}
                        >
                          {step.preview}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        {/* Section 3: Why SkillSetu + FAQ (2 Columns, No Filled FAQ Box) */}
        <section
          id="about"
          className="scroll-mt-28 border-t border-white/[0.06] py-24"
        >
          <div className="mx-auto max-w-5xl px-6 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Why SkillSetu
              </h2>
              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                Generic practice sets hide which sub-topics are actually holding
                you back. SkillSetu maps every quiz question to specific
                topics, unlocks targeted study material when you score under
                75%, and verifies mastery with a short retest.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-white"
                    >
                      <span>{item.question}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
                          isOpen && "rotate-180 text-[#FACC15]"
                        )}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-slate-300">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t border-white/[0.06] py-24">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Check where your skills stand today
              </h2>
              <p className="text-sm text-slate-300">
                Create an account or sign in to begin your first diagnostic.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={isAuthenticated ? "/dashboard" : "/signup"}
                className="rounded-lg bg-[#FACC15] px-6 py-3 text-sm font-semibold text-black transition-opacity hover:opacity-90"
              >
                Start Diagnostic
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className={cn(
                    "rounded-lg px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-[#FACC15] hover:text-white",
                    GLASS_SURFACE
                  )}
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#16161B] bg-[#050507] py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-400">
          <a href="#top" className="font-semibold text-white">
            SkillSetu
          </a>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#steps" className="transition-colors hover:text-white">
              Overview
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-white"
            >
              How It Works
            </a>
            <a href="#about" className="transition-colors hover:text-white">
              About
            </a>
            <Link to="/login" className="transition-colors hover:text-white">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
