import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  Target,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/assessments", label: "Assessments", icon: ClipboardList },
  { to: "/gaps", label: "Competency Gaps", icon: Target },
  { to: "/roles/jd", label: "Job Description", icon: FileText },
  { to: "/roles/resume", label: "Resume", icon: Upload },
] as const;

function getInitials(name: string | undefined, email: string | undefined): string {
  const source = (name || email || "L").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function FloatingNavbar() {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/", { replace: true });
  }
  const isAdmin = user?.role === "ADMIN";
  const initials = getInitials(user?.name, user?.email);

  const navItems = isAdmin
    ? [...NAV_ITEMS, { to: "/admin", label: "Admin", icon: ShieldAlert }]
    : [...NAV_ITEMS];

  function isRouteActive(to: string): boolean {
    return (
      pathname === to ||
      (to === "/assessments" && pathname.startsWith("/assessments")) ||
      (to === "/admin" && pathname.startsWith("/admin"))
    );
  }

  return (
    <>
      {/* Fixed Left Sidebar (Desktop lg+) */}
      <aside className="relative z-20 w-[220px] shrink-0 hidden lg:flex flex-col justify-between bg-[#08080A] border-r border-[#16161B] min-h-screen top-0 h-screen">
        <div className="py-5 space-y-6">
          <Link
            to="/dashboard"
            className="flex items-center px-5 text-base font-bold tracking-tight text-white transition-opacity hover:opacity-85"
          >
            <span>SkillSetu</span>
          </Link>

          <nav aria-label="Primary Navigation" className="space-y-1 px-2.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-r-md transition-colors border-l-2",
                    active
                      ? "border-[#FACC15] bg-[#141418] text-[#FACC15]"
                      : "border-transparent text-slate-400 hover:bg-[#141418]/60 hover:text-slate-200"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-[#FACC15]" : "text-slate-400"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#16161B] p-3.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#141418]"
                aria-label="Account menu"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#131317] border border-[#23232B] text-xs font-semibold text-[#FACC15] tabular-nums">
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-slate-200">
                    {user?.name ?? "Learner"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isAdmin ? "Admin" : "Learner"}
                  </div>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-52">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-0.5">
                  <p className="text-sm font-medium text-foreground">
                    {user?.name ?? "Learner"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void handleSignOut()}
                className="text-rose-500 focus:text-rose-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Compact Mobile Top Bar (< lg) */}
      <header className="lg:hidden sticky top-0 z-40 border-b border-[#16161B] bg-[#08080A] px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/dashboard"
            className="text-sm font-bold text-white"
          >
            <span>SkillSetu</span>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#131317] border border-[#23232B] text-xs font-semibold text-[#FACC15]"
                aria-label="Account menu"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="font-normal">
                <p className="text-sm font-medium text-foreground">
                  {user?.name ?? "Learner"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.email}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void handleSignOut()}
                className="text-rose-500 focus:text-rose-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <nav className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {navItems.map((item) => {
            const active = isRouteActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  "px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors",
                  active
                    ? "bg-[#141418] text-[#FACC15] border border-[#1D1D24]"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </header>
    </>
  );
}
