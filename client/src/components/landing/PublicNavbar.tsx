import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const SECTION_LINKS = [
  { id: "steps", label: "Overview" },
  { id: "how-it-works", label: "How It Works" },
  { id: "about", label: "About" },
] as const;

export function PublicNavbar() {
  const { session, loading } = useAuth();
  const isAuthenticated = !loading && Boolean(session);

  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("top");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function handleScroll() {
      const y = window.scrollY;
      setScrolledPastHero(y > 360);

      let current = "top";
      for (const item of SECTION_LINKS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = item.id;
        }
      }
      setActiveSection(current);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function scrollToSection(id: string) {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="sticky top-4 z-40 mx-auto w-full max-w-[900px] px-4 pt-4">
      <div className="relative">
        <nav
          aria-label="Public navigation"
          className={cn(
            "flex h-14 items-center justify-between rounded-full border border-white/10 px-5 backdrop-blur-[12px] shadow-[0_8px_30px_rgba(0,0,0,0.45)] transition-colors duration-200",
            scrolledPastHero ? "bg-[#08080A]/70" : "bg-[#08080A]/30"
          )}
        >
          {/* Left: Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("top");
            }}
            className="text-sm font-bold tracking-tight text-white transition-opacity hover:opacity-85 shrink-0"
          >
            SkillSetu
          </a>

          {/* Center: One-Page Section Links */}
          <div className="hidden md:flex items-center gap-7 text-[13px]">
            {SECTION_LINKS.map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={cn(
                    "font-medium transition-colors whitespace-nowrap",
                    active
                      ? "text-[#FACC15]"
                      : "text-slate-300 hover:text-white"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </div>

          {/* Right: Sign In + Start Diagnostic + Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-full bg-[#FACC15] px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
              >
                Start Diagnostic
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden md:inline-block text-[13px] font-medium text-slate-300 transition-colors hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full bg-[#FACC15] px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
                >
                  Start Diagnostic
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-200 hover:bg-white/10"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Dropdown (absolute outside document flow so opening doesn't shift LandingHero) */}
        {menuOpen && (
          <div className="md:hidden absolute left-0 right-0 top-full mt-2 rounded-2xl border border-white/10 bg-[#08080A]/95 p-3 backdrop-blur-[12px] shadow-xl space-y-1">
            {SECTION_LINKS.map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={cn(
                    "block rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-white/10 text-[#FACC15]"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
            {!isAuthenticated && (
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white border-t border-white/10 mt-1 pt-2.5"
              >
                Sign In
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
