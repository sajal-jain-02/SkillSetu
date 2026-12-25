import { Outlet, useLocation } from "react-router-dom";
import { FloatingNavbar } from "@/components/layout/FloatingNavbar";
import { DashboardBgPreview } from "@/components/ui/DashboardBgPreview";

const CUBES_ROUTES = new Set([
  "/dashboard",
  "/assessments",
  "/gaps",
  "/roles/jd",
  "/roles/resume",
]);

export function AppShell() {
  const { pathname } = useLocation();
  const showCubes = CUBES_ROUTES.has(pathname);

  return (
    <div className="relative min-h-screen bg-[#050507] text-slate-100 flex flex-col lg:flex-row">
      {showCubes && <DashboardBgPreview />}
      <FloatingNavbar />
      <main className="relative z-10 flex-1 min-w-0 px-5 sm:px-8 py-6">
        <Outlet />
      </main>
    </div>
  );
}
