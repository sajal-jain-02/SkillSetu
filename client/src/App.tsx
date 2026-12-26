import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminRoute } from "@/components/auth/AdminRoute";
import { AppShell } from "@/components/layout/AppShell";
import { FullScreenLoader } from "@/components/ui/FullScreenLoader";
import { EntryPage } from "@/pages/EntryPage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";

const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const AssessmentsSetupPage = lazy(() =>
  import("@/pages/AssessmentsSetupPage").then((m) => ({
    default: m.AssessmentsSetupPage,
  }))
);
const AssessmentExamPage = lazy(() =>
  import("@/pages/AssessmentExamPage").then((m) => ({
    default: m.AssessmentExamPage,
  }))
);
const AssessmentResultPage = lazy(() =>
  import("@/pages/AssessmentResultPage").then((m) => ({
    default: m.AssessmentResultPage,
  }))
);
const GapsPage = lazy(() =>
  import("@/pages/GapsPage").then((m) => ({ default: m.GapsPage }))
);
const JobDescriptionPage = lazy(() =>
  import("@/pages/JobDescriptionPage").then((m) => ({
    default: m.JobDescriptionPage,
  }))
);
const ResumeAnalysisPage = lazy(() =>
  import("@/pages/ResumeAnalysisPage").then((m) => ({
    default: m.ResumeAnalysisPage,
  }))
);
const AdminPage = lazy(() =>
  import("@/pages/AdminPage").then((m) => ({ default: m.AdminPage }))
);

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense
          fallback={
            <FullScreenLoader
              open
              title="Loading view"
              subtitle="Preparing workspace..."
            />
          }
        >
          <Routes>
            <Route path="/" element={<EntryPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            <Route element={<ProtectedRoute />}>
              {/* Distraction-free exam route without navbar */}
              <Route path="/assessments/:id" element={<AssessmentExamPage />} />

              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/assessments" element={<AssessmentsSetupPage />} />
                <Route
                  path="/assessments/:id/result"
                  element={<AssessmentResultPage />}
                />
                <Route path="/gaps" element={<GapsPage />} />
                <Route
                  path="/roles"
                  element={<Navigate to="/roles/jd" replace />}
                />
                <Route path="/roles/jd" element={<JobDescriptionPage />} />
                <Route path="/roles/resume" element={<ResumeAnalysisPage />} />

                <Route element={<AdminRoute />}>
                  <Route path="/admin" element={<AdminPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
